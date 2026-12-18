using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OsakaSpa.Api.Data.Migrations;

/// <inheritdoc />
public partial class _20261218041000_AddArticleRichFields : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "ContentHtml",
            table: "Articles",
            type: "nvarchar(max)",
            nullable: true);

        migrationBuilder.AddColumn<bool>(
            name: "IsActive",
            table: "Articles",
            type: "bit",
            nullable: false,
            defaultValue: true);

        migrationBuilder.AddColumn<string>(
            name: "MetaDescription",
            table: "Articles",
            type: "nvarchar(500)",
            maxLength: 500,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "MetaTitle",
            table: "Articles",
            type: "nvarchar(250)",
            maxLength: 250,
            nullable: true);

        migrationBuilder.AddColumn<bool>(
            name: "ShowOnHome",
            table: "Articles",
            type: "bit",
            nullable: false,
            defaultValue: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "ContentHtml", table: "Articles");
        migrationBuilder.DropColumn(name: "IsActive", table: "Articles");
        migrationBuilder.DropColumn(name: "MetaDescription", table: "Articles");
        migrationBuilder.DropColumn(name: "MetaTitle", table: "Articles");
        migrationBuilder.DropColumn(name: "ShowOnHome", table: "Articles");
    }
}
