using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OsakaSpa.Api.Data.Migrations;

/// <inheritdoc />
public partial class _20261217072825_AddEmailSettingsAndLogs : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "NotificationEmail",
            table: "Branches",
            type: "nvarchar(200)",
            maxLength: 200,
            nullable: true);

        migrationBuilder.CreateTable(
            name: "EmailLogs",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                BookingId = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: true),
                BranchId = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: true),
                Kind = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                ToEmail = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                Subject = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                ErrorMessage = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: true),
                CreatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_EmailLogs", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "EmailSettings",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false),
                Enabled = table.Column<bool>(type: "bit", nullable: false),
                SmtpHost = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                SmtpPort = table.Column<int>(type: "int", nullable: false),
                UseSsl = table.Column<bool>(type: "bit", nullable: false),
                Username = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                Password = table.Column<string>(type: "nvarchar(400)", maxLength: 400, nullable: false),
                FromEmail = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                FromName = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                AdminNotificationEmail = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                SiteUrl = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                SendCustomerOnCreate = table.Column<bool>(type: "bit", nullable: false),
                SendCustomerOnConfirm = table.Column<bool>(type: "bit", nullable: false),
                SendCustomerOnCancel = table.Column<bool>(type: "bit", nullable: false),
                SendAdminOnNewOrder = table.Column<bool>(type: "bit", nullable: false),
                UpdatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_EmailSettings", x => x.Id);
            });

        migrationBuilder.CreateIndex(
            name: "IX_EmailLogs_BookingId",
            table: "EmailLogs",
            column: "BookingId");

        migrationBuilder.CreateIndex(
            name: "IX_EmailLogs_BranchId",
            table: "EmailLogs",
            column: "BranchId");

        migrationBuilder.CreateIndex(
            name: "IX_EmailLogs_CreatedAt",
            table: "EmailLogs",
            column: "CreatedAt");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "EmailLogs");

        migrationBuilder.DropTable(
            name: "EmailSettings");

        migrationBuilder.DropColumn(
            name: "NotificationEmail",
            table: "Branches");
    }
}
