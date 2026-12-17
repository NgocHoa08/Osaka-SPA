using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OsakaSpa.Api.Data.Migrations;

/// <inheritdoc />
public partial class _20261217070416_AddBranchAdminAndAccountConfig : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "BranchId",
            table: "Consultations",
            type: "nvarchar(64)",
            maxLength: 64,
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "BranchId",
            table: "AdminUsers",
            type: "nvarchar(64)",
            maxLength: 64,
            nullable: true);

        migrationBuilder.AddColumn<bool>(
            name: "IsActive",
            table: "AdminUsers",
            type: "bit",
            nullable: false,
            defaultValue: true);

        migrationBuilder.CreateIndex(
            name: "IX_Consultations_BranchId",
            table: "Consultations",
            column: "BranchId");

        migrationBuilder.CreateIndex(
            name: "IX_AdminUsers_BranchId",
            table: "AdminUsers",
            column: "BranchId");

        migrationBuilder.AddForeignKey(
            name: "FK_AdminUsers_Branches_BranchId",
            table: "AdminUsers",
            column: "BranchId",
            principalTable: "Branches",
            principalColumn: "Id",
            onDelete: ReferentialAction.SetNull);

        migrationBuilder.AddForeignKey(
            name: "FK_Consultations_Branches_BranchId",
            table: "Consultations",
            column: "BranchId",
            principalTable: "Branches",
            principalColumn: "Id",
            onDelete: ReferentialAction.SetNull);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropForeignKey(
            name: "FK_AdminUsers_Branches_BranchId",
            table: "AdminUsers");

        migrationBuilder.DropForeignKey(
            name: "FK_Consultations_Branches_BranchId",
            table: "Consultations");

        migrationBuilder.DropIndex(
            name: "IX_Consultations_BranchId",
            table: "Consultations");

        migrationBuilder.DropIndex(
            name: "IX_AdminUsers_BranchId",
            table: "AdminUsers");

        migrationBuilder.DropColumn(
            name: "BranchId",
            table: "Consultations");

        migrationBuilder.DropColumn(
            name: "BranchId",
            table: "AdminUsers");

        migrationBuilder.DropColumn(
            name: "IsActive",
            table: "AdminUsers");
    }
}
