using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace OsakaSpa.Api.Data.Migrations;

/// <inheritdoc />
public partial class _20261217064635_InitialCreate : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "AdminUsers",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                Username = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                PasswordHash = table.Column<string>(type: "nvarchar(400)", maxLength: 400, nullable: false),
                DisplayName = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                Role = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                CreatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_AdminUsers", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "Articles",
            columns: table => new
            {
                Slug = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                Title = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                Excerpt = table.Column<string>(type: "nvarchar(600)", maxLength: 600, nullable: false),
                Image = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                ImagePos = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: true),
                Category = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                Date = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false),
                Author = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                BodyJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                SortOrder = table.Column<int>(type: "int", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Articles", x => x.Slug);
            });

        migrationBuilder.CreateTable(
            name: "Branches",
            columns: table => new
            {
                Id = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                Name = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                ShortName = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                Address = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                Phone = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                Hours = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                Capacity = table.Column<int>(type: "int", nullable: false),
                Image = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                MapUrl = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                MapEmbed = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                SortOrder = table.Column<int>(type: "int", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Branches", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "Consultations",
            columns: table => new
            {
                Id = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                Name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                Phone = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                Topic = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                Message = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                CreatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                Handled = table.Column<bool>(type: "bit", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Consultations", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "Faqs",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                Question = table.Column<string>(type: "nvarchar(400)", maxLength: 400, nullable: false),
                Answer = table.Column<string>(type: "nvarchar(2000)", maxLength: 2000, nullable: false),
                SortOrder = table.Column<int>(type: "int", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Faqs", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "Promotions",
            columns: table => new
            {
                Id = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                Title = table.Column<string>(type: "nvarchar(250)", maxLength: 250, nullable: false),
                Excerpt = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                Image = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                DiscountPercent = table.Column<int>(type: "int", nullable: false),
                ValidUntil = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false),
                AppliesToJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                DetailsJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                SortOrder = table.Column<int>(type: "int", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Promotions", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "ServiceCategories",
            columns: table => new
            {
                Slug = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                Name = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                TabLabel = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                ShortDesc = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: false),
                CardImage = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                CardImagePos = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: true),
                AltCardJson = table.Column<string>(type: "nvarchar(max)", nullable: true),
                Featured = table.Column<bool>(type: "bit", nullable: false),
                SortOrder = table.Column<int>(type: "int", nullable: false),
                HeroJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                IntroJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                ProblemsJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                ProcessJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                BenefitsJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                SpacesJson = table.Column<string>(type: "nvarchar(max)", nullable: false),
                FaqsJson = table.Column<string>(type: "nvarchar(max)", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_ServiceCategories", x => x.Slug);
            });

        migrationBuilder.CreateTable(
            name: "Testimonials",
            columns: table => new
            {
                Id = table.Column<string>(type: "nvarchar(40)", maxLength: 40, nullable: false),
                Name = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                Location = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                Rating = table.Column<int>(type: "int", nullable: false),
                Text = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: false),
                Avatar = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                Photo = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: true),
                PhotoPos = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: true),
                SortOrder = table.Column<int>(type: "int", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Testimonials", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "Treatments",
            columns: table => new
            {
                Id = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                CategoryId = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                Name = table.Column<string>(type: "nvarchar(200)", maxLength: 200, nullable: false),
                Duration = table.Column<int>(type: "int", nullable: false),
                Price = table.Column<int>(type: "int", nullable: false),
                Gender = table.Column<string>(type: "nvarchar(16)", maxLength: 16, nullable: true),
                Description = table.Column<string>(type: "nvarchar(600)", maxLength: 600, nullable: false),
                Image = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: false),
                ImagePos = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: true),
                Popular = table.Column<bool>(type: "bit", nullable: false),
                SortOrder = table.Column<int>(type: "int", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Treatments", x => x.Id);
                table.ForeignKey(
                    name: "FK_Treatments_ServiceCategories_CategoryId",
                    column: x => x.CategoryId,
                    principalTable: "ServiceCategories",
                    principalColumn: "Slug",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "Bookings",
            columns: table => new
            {
                Id = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                Name = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                Phone = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                Email = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: true),
                People = table.Column<int>(type: "int", nullable: false),
                BranchId = table.Column<string>(type: "nvarchar(64)", maxLength: 64, nullable: false),
                ServiceId = table.Column<string>(type: "nvarchar(80)", maxLength: 80, nullable: false),
                Date = table.Column<string>(type: "nvarchar(10)", maxLength: 10, nullable: false),
                Time = table.Column<string>(type: "nvarchar(5)", maxLength: 5, nullable: false),
                Duration = table.Column<int>(type: "int", nullable: false),
                Note = table.Column<string>(type: "nvarchar(500)", maxLength: 500, nullable: true),
                Total = table.Column<int>(type: "int", nullable: false),
                Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                CreatedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Bookings", x => x.Id);
                table.ForeignKey(
                    name: "FK_Bookings_Branches_BranchId",
                    column: x => x.BranchId,
                    principalTable: "Branches",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
                table.ForeignKey(
                    name: "FK_Bookings_Treatments_ServiceId",
                    column: x => x.ServiceId,
                    principalTable: "Treatments",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateIndex(
            name: "IX_AdminUsers_Username",
            table: "AdminUsers",
            column: "Username",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_Articles_Category",
            table: "Articles",
            column: "Category");

        migrationBuilder.CreateIndex(
            name: "IX_Articles_Date",
            table: "Articles",
            column: "Date");

        migrationBuilder.CreateIndex(
            name: "IX_Bookings_BranchId_Date_Status",
            table: "Bookings",
            columns: new[] { "BranchId", "Date", "Status" });

        migrationBuilder.CreateIndex(
            name: "IX_Bookings_Phone",
            table: "Bookings",
            column: "Phone");

        migrationBuilder.CreateIndex(
            name: "IX_Bookings_ServiceId",
            table: "Bookings",
            column: "ServiceId");

        migrationBuilder.CreateIndex(
            name: "IX_Bookings_Status",
            table: "Bookings",
            column: "Status");

        migrationBuilder.CreateIndex(
            name: "IX_Consultations_CreatedAt",
            table: "Consultations",
            column: "CreatedAt");

        migrationBuilder.CreateIndex(
            name: "IX_Consultations_Handled",
            table: "Consultations",
            column: "Handled");

        migrationBuilder.CreateIndex(
            name: "IX_Treatments_CategoryId",
            table: "Treatments",
            column: "CategoryId");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "AdminUsers");

        migrationBuilder.DropTable(
            name: "Articles");

        migrationBuilder.DropTable(
            name: "Bookings");

        migrationBuilder.DropTable(
            name: "Consultations");

        migrationBuilder.DropTable(
            name: "Faqs");

        migrationBuilder.DropTable(
            name: "Promotions");

        migrationBuilder.DropTable(
            name: "Testimonials");

        migrationBuilder.DropTable(
            name: "Branches");

        migrationBuilder.DropTable(
            name: "Treatments");

        migrationBuilder.DropTable(
            name: "ServiceCategories");
    }
}
