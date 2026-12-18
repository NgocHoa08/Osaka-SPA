using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OsakaSpa.Api.Data.Migrations;

/// <inheritdoc />
public partial class _20261218032500_AddMediaAssets : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "MediaAssets",
            columns: table => new
            {
                Id = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                FileName = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                Title = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                Folder = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                ContentType = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                SizeBytes = table.Column<long>(type: "bigint", nullable: false),
                Width = table.Column<int>(type: "int", nullable: false),
                Height = table.Column<int>(type: "int", nullable: false),
                Data = table.Column<byte[]>(type: "varbinary(max)", nullable: false),
                UploadedBy = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                CreatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_MediaAssets", x => x.Id);
            });

        migrationBuilder.CreateIndex(
            name: "IX_MediaAssets_CreatedAt",
            table: "MediaAssets",
            column: "CreatedAt");

        migrationBuilder.CreateIndex(
            name: "IX_MediaAssets_Folder",
            table: "MediaAssets",
            column: "Folder");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "MediaAssets");
    }
}
