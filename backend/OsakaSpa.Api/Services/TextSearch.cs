using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace OsakaSpa.Api.Services;

public static partial class TextSearch
{
    [GeneratedRegex(@"\s+")]
    private static partial Regex MultiSpaceRegex();

    /// <summary>Remove Vietnamese diacritics and lowercase — "Gội Đầu" -> "goi dau".</summary>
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
        return MultiSpaceRegex().Replace(sb.ToString(), " ").Trim();
    }

    /// <summary>
    /// Relevance score of an item for a query (diacritic-insensitive).
    /// Every query token must appear (AND semantics); title hits & full-phrase hits weigh more.
    /// </summary>
    public static int ScoreMatch(string title, string? text, IEnumerable<string>? keywords, string query)
    {
        var q = Normalize(query);
        if (q.Length == 0) return 0;

        var tokens = q.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var normTitle = Normalize(title);
        var titleWords = normTitle.Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var bodySource = string.Join(' ', new[] { text ?? "" }.Concat(keywords ?? []));
        var normBody = Normalize(bodySource);

        var score = 0;
        foreach (var t in tokens)
        {
            var inTitle = normTitle.Contains(t, StringComparison.Ordinal);
            var inBody = normBody.Contains(t, StringComparison.Ordinal);
            if (!inTitle && !inBody) return 0;
            if (inTitle) score += 3;
            if (inBody) score += 1;
            if (titleWords.Any(w => w.StartsWith(t, StringComparison.Ordinal))) score += 1;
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
