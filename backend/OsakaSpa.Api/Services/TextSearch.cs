using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace OsakaSpa.Api.Services;

public static partial class TextSearch
{
    [GeneratedRegex(@"[^a-z0-9\s]")]
    private static partial Regex NonAsciiAlnumRegex();

    [GeneratedRegex(@"[^\p{L}\p{N}\s]")]
    private static partial Regex NonUnicodeAlnumRegex();

    [GeneratedRegex(@"\s+")]
    private static partial Regex MultiSpaceRegex();

    private static readonly string[] FemaleQueryPhrases =
    [
        "danh cho nu",
        "cho nu",
        "nu gioi",
        "phai nu",
        "phai dep",
        "chi em",
    ];

    private static readonly string[] MaleQueryPhrases =
    [
        "danh cho nam",
        "cho nam",
        "nam gioi",
        "phai manh",
        "quy ong",
    ];

    private static readonly string[] FemaleBeautyHints =
    [
        "tam trang",
        "u trang",
        "giam beo",
        "tay te bao chet",
        "triet long",
        "lam hong",
        "phun xam",
        "noi mi",
        "uon mi",
        "lam mong",
        "nail",
        "me bau",
        "ba bau",
        "sau sinh",
        "phai dep",
        "chi em",
    ];

    /// <summary>Remove Vietnamese diacritics, punctuation, and lowercase — "Gội Đầu" -> "goi dau".</summary>
    public static string Normalize(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return "";
        var decomposed = input.Normalize(NormalizationForm.FormD);
        var sb = new StringBuilder(decomposed.Length);
        foreach (var ch in decomposed)
        {
            var cat = CharUnicodeInfo.GetUnicodeCategory(ch);
            if (cat == UnicodeCategory.NonSpacingMark) continue;
            sb.Append(ch switch
            {
                'đ' => 'd',
                'Đ' => 'd',
                _ => char.ToLowerInvariant(ch)
            });
        }
        var stripped = NonAsciiAlnumRegex().Replace(sb.ToString(), " ");
        return MultiSpaceRegex().Replace(stripped, " ").Trim();
    }

    /// <summary>Lowercase keeping Vietnamese diacritics, replacing punctuation with spaces.</summary>
    public static string NormalizeKeepTone(string? input)
    {
        if (string.IsNullOrWhiteSpace(input)) return "";
        var lower = input.Normalize(NormalizationForm.FormC).ToLowerInvariant();
        var stripped = NonUnicodeAlnumRegex().Replace(lower, " ");
        return MultiSpaceRegex().Replace(stripped, " ").Trim();
    }

    private static bool HasDiacritics(string word)
    {
        if (word.Contains('đ') || word.Contains('Đ')) return true;
        foreach (var ch in word.Normalize(NormalizationForm.FormD))
        {
            if (CharUnicodeInfo.GetUnicodeCategory(ch) == UnicodeCategory.NonSpacingMark) return true;
        }
        return false;
    }

    private static bool TokenMatchesWords(string[] words, string token)
    {
        if (token.Length <= 2)
            return words.Any(w => string.Equals(w, token, StringComparison.Ordinal));
        return words.Any(w => w.StartsWith(token, StringComparison.Ordinal));
    }

    /// <summary>
    /// Detect gender intent ("nam" / "nu") from a search query without mistaking
    /// accented Vietnamese words like "nám", "năm", "nằm", "nước", "nuôi", or "Việt Nam".
    /// </summary>
    public static (string? Gender, string CleanedQuery) DetectQueryGender(string? rawQuery)
    {
        var toned = NormalizeKeepTone(rawQuery);
        if (toned.Length == 0) return (null, "");

        var tonedWords = toned.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var plain = Normalize(rawQuery);
        var plainWords = plain.Split(' ', StringSplitOptions.RemoveEmptyEntries);

        var hasNam = false;
        for (var i = 0; i < tonedWords.Length; i++)
        {
            if (tonedWords[i] == "nam" && (i == 0 || (tonedWords[i - 1] != "việt" && tonedWords[i - 1] != "viet")))
            {
                hasNam = true;
                break;
            }
        }
        if (!hasNam && MaleQueryPhrases.Any(p => $" {plain} ".Contains($" {p} ", StringComparison.Ordinal)))
            hasNam = true;

        var hasNu =
            tonedWords.Contains("nữ") ||
            plainWords.Contains("nu") ||
            FemaleQueryPhrases.Any(p => $" {plain} ".Contains($" {p} ", StringComparison.Ordinal));

        if (hasNam && hasNu) return (null, (rawQuery ?? "").Trim());
        var gender = hasNam ? "nam" : hasNu ? "nu" : null;
        if (gender is null) return (null, (rawQuery ?? "").Trim());

        var cleaned = $" {toned} ";
        string[] stripList = gender == "nam"
            ? ["dành cho nam giới", "danh cho nam gioi", "dành cho nam", "danh cho nam", "cho nam giới", "cho nam gioi", "cho nam", "nam giới", "nam gioi", "phái mạnh", "phai manh", "quý ông", "quy ong", "nam"]
            : ["dành cho nữ giới", "danh cho nu gioi", "dành cho nữ", "danh cho nu", "cho nữ giới", "cho nu gioi", "cho nữ", "cho nu", "nữ giới", "nu gioi", "phái nữ", "phai nu", "phái đẹp", "phai dep", "chị em", "chi em", "nữ", "nu"];

        foreach (var phrase in stripList)
            cleaned = cleaned.Replace($" {phrase} ", " ", StringComparison.Ordinal);

        cleaned = MultiSpaceRegex().Replace(cleaned, " ").Trim();
        foreach (var prefix in new[] { "dành cho ", "danh cho ", "cho ", "của ", "cua " })
        {
            if (cleaned.StartsWith(prefix, StringComparison.Ordinal))
                cleaned = cleaned[prefix.Length..].Trim();
        }
        if (cleaned is "dành cho" or "danh cho" or "cho" or "của" or "cua")
            cleaned = "";

        return (gender, cleaned);
    }

    /// <summary>Resolve effective treatment gender ('nam' | 'nu' | null) honoring explicit tag and inferring untagged items.</summary>
    public static string? ResolveTreatmentGender(string? explicitGender, string name, string? description = null)
    {
        if (string.Equals(explicitGender, "nam", StringComparison.OrdinalIgnoreCase)) return "nam";
        if (string.Equals(explicitGender, "nu", StringComparison.OrdinalIgnoreCase)) return "nu";

        var tonedWords = NormalizeKeepTone(name).Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var plain = Normalize(name);

        var hasNam = false;
        for (var i = 0; i < tonedWords.Length; i++)
        {
            if (tonedWords[i] == "nam" && (i == 0 || (tonedWords[i - 1] != "việt" && tonedWords[i - 1] != "viet")))
            {
                hasNam = true;
                break;
            }
        }
        var hasNu = tonedWords.Contains("nữ");

        if (hasNu && !hasNam) return "nu";
        if (hasNam && !hasNu) return "nam";

        if (FemaleBeautyHints.Any(kw => $" {plain} ".Contains($" {kw} ", StringComparison.Ordinal)))
            return "nu";

        if (!string.IsNullOrWhiteSpace(description))
        {
            var descPlain = Normalize(description);
            var hasBoth = descPlain.Contains("nam va nu", StringComparison.Ordinal) || descPlain.Contains("nam nu", StringComparison.Ordinal);
            if (!hasBoth)
            {
                if (new[] { "danh rieng cho nu", "chi danh cho nu", "cho phai dep", "phai nu", "chi em phu nu" }
                    .Any(p => $" {descPlain} ".Contains($" {p} ", StringComparison.Ordinal)))
                    return "nu";
                if (new[] { "danh rieng cho nam", "chi danh cho nam", "cho phai manh", "phai manh", "quy ong" }
                    .Any(p => $" {descPlain} ".Contains($" {p} ", StringComparison.Ordinal)))
                    return "nam";
            }
        }

        return null;
    }

    public static string[] TreatmentGenderKeywords(string? resolvedGender) => resolvedGender switch
    {
        "nam" => ["nam", "dành cho nam", "nam giới", "phái mạnh"],
        "nu" => ["nữ", "dành cho nữ", "nữ giới", "phái đẹp"],
        _ => ["nam nữ", "cả nam và nữ"],
    };

    /// <summary>
    /// Relevance score of an item for a query (diacritic-insensitive with word-boundary precision).
    /// Every query token must appear at a word boundary (exact word for &lt;=2 chars); title hits &amp; full-phrase hits weigh more.
    /// </summary>
    public static int ScoreMatch(string title, string? text, IEnumerable<string>? keywords, string query)
    {
        var q = Normalize(query);
        if (q.Length == 0) return 0;

        var tokens = q.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var tonedTokens = NormalizeKeepTone(query).Split(' ', StringSplitOptions.RemoveEmptyEntries);

        var normTitle = Normalize(title);
        var titleWords = normTitle.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var titleTonedWords = NormalizeKeepTone(title).Split(' ', StringSplitOptions.RemoveEmptyEntries);

        var bodySource = string.Join(' ', new[] { text ?? "" }.Concat(keywords ?? []));
        var normBody = Normalize(bodySource);
        var bodyWords = normBody.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var bodyTonedWords = NormalizeKeepTone(bodySource).Split(' ', StringSplitOptions.RemoveEmptyEntries);

        var score = 0;
        for (var i = 0; i < tokens.Length; i++)
        {
            var t = tokens[i];
            var tonedTok = i < tonedTokens.Length ? tonedTokens[i] : "";
            var requireTone = tonedTok.Length > 0 && HasDiacritics(tonedTok);

            var inTitle = TokenMatchesWords(titleWords, t);
            var inBody = TokenMatchesWords(bodyWords, t);
            if (!inTitle && !inBody) return 0;

            if (requireTone)
            {
                var toneInTitle = TokenMatchesWords(titleTonedWords, tonedTok);
                var toneInBody = TokenMatchesWords(bodyTonedWords, tonedTok);
                if (!toneInTitle && !toneInBody) return 0;
                if (toneInTitle) score += 2;
                if (toneInBody) score += 1;
            }

            if (inTitle) score += 3;
            if (inBody) score += 1;
            if (titleWords.Any(w => string.Equals(w, t, StringComparison.Ordinal))) score += 1;
        }

        if (normTitle.Contains(q, StringComparison.Ordinal)) score += 5;
        if (normTitle.StartsWith(q, StringComparison.Ordinal)) score += 2;
        return score;
    }

    public static List<T> Search<T>(
        IEnumerable<T> items,
        string query,
        Func<T, (string Title, string? Text, IEnumerable<string>? Keywords)> selector)
    {
        return items
            .Select((item, idx) =>
            {
                var s = selector(item);
                return (Item: item, Index: idx, Score: ScoreMatch(s.Title, s.Text, s.Keywords, query));
            })
            .Where(x => x.Score > 0)
            .OrderByDescending(x => x.Score)
            .ThenBy(x => x.Index)
            .Select(x => x.Item)
            .ToList();
    }
}
