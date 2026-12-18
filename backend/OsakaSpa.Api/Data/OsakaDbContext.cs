using Microsoft.EntityFrameworkCore;
using OsakaSpa.Api.Models;

namespace OsakaSpa.Api.Data;

public class OsakaDbContext(DbContextOptions<OsakaDbContext> options) : DbContext(options)
{
    public DbSet<BranchEntity> Branches => Set<BranchEntity>();
    public DbSet<ServiceCategoryEntity> ServiceCategories => Set<ServiceCategoryEntity>();
    public DbSet<TreatmentEntity> Treatments => Set<TreatmentEntity>();
    public DbSet<BookingEntity> Bookings => Set<BookingEntity>();
    public DbSet<ConsultationEntity> Consultations => Set<ConsultationEntity>();
    public DbSet<PromotionEntity> Promotions => Set<PromotionEntity>();
    public DbSet<TestimonialEntity> Testimonials => Set<TestimonialEntity>();
    public DbSet<ArticleEntity> Articles => Set<ArticleEntity>();
    public DbSet<FaqEntity> Faqs => Set<FaqEntity>();
    public DbSet<AdminUserEntity> AdminUsers => Set<AdminUserEntity>();
    public DbSet<EmailSettingEntity> EmailSettings => Set<EmailSettingEntity>();
    public DbSet<EmailLogEntity> EmailLogs => Set<EmailLogEntity>();
    public DbSet<SiteSettingEntity> SiteSettings => Set<SiteSettingEntity>();
    public DbSet<MediaAssetEntity> MediaAssets => Set<MediaAssetEntity>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<BranchEntity>(e =>
        {
            e.ToTable("Branches");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(64);
            e.Property(x => x.Name).HasMaxLength(150).IsRequired();
            e.Property(x => x.ShortName).HasMaxLength(80).IsRequired();
            e.Property(x => x.Address).HasMaxLength(300).IsRequired();
            e.Property(x => x.Phone).HasMaxLength(32).IsRequired();
            e.Property(x => x.Hours).HasMaxLength(64).IsRequired();
            e.Property(x => x.NotificationEmail).HasMaxLength(200);
            e.Property(x => x.Image).HasMaxLength(300).IsRequired();
            e.Property(x => x.MapUrl).HasMaxLength(500).IsRequired();
            e.Property(x => x.MapEmbed).HasMaxLength(500).IsRequired();
        });

        model.Entity<ServiceCategoryEntity>(e =>
        {
            e.ToTable("ServiceCategories");
            e.HasKey(x => x.Slug);
            e.Property(x => x.Slug).HasMaxLength(100);
            e.Property(x => x.Name).HasMaxLength(150).IsRequired();
            e.Property(x => x.TabLabel).HasMaxLength(150).IsRequired();
            e.Property(x => x.ShortDesc).HasMaxLength(500).IsRequired();
            e.Property(x => x.CardImage).HasMaxLength(300).IsRequired();
            e.Property(x => x.CardImagePos).HasMaxLength(64);
        });

        model.Entity<TreatmentEntity>(e =>
        {
            e.ToTable("Treatments");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(80);
            e.Property(x => x.CategoryId).HasMaxLength(100).IsRequired();
            e.Property(x => x.Name).HasMaxLength(200).IsRequired();
            e.Property(x => x.Gender).HasMaxLength(16);
            e.Property(x => x.Description).HasMaxLength(600).IsRequired();
            e.Property(x => x.Image).HasMaxLength(300).IsRequired();
            e.Property(x => x.ImagePos).HasMaxLength(64);
            e.HasIndex(x => x.CategoryId);
            e.HasOne(x => x.Category)
                .WithMany(c => c.Treatments)
                .HasForeignKey(x => x.CategoryId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        model.Entity<BookingEntity>(e =>
        {
            e.ToTable("Bookings");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(32);
            e.Property(x => x.Name).HasMaxLength(100).IsRequired();
            e.Property(x => x.Phone).HasMaxLength(20).IsRequired();
            e.Property(x => x.Email).HasMaxLength(150);
            e.Property(x => x.BranchId).HasMaxLength(64).IsRequired();
            e.Property(x => x.ServiceId).HasMaxLength(80).IsRequired();
            e.Property(x => x.Date).HasMaxLength(10).IsRequired();
            e.Property(x => x.Time).HasMaxLength(5).IsRequired();
            e.Property(x => x.Note).HasMaxLength(500);
            e.Property(x => x.Status).HasMaxLength(20).IsRequired();

            e.HasIndex(x => new { x.BranchId, x.Date, x.Status });
            e.HasIndex(x => x.Phone);
            e.HasIndex(x => x.Status);

            e.HasOne(x => x.Branch)
                .WithMany(b => b.Bookings)
                .HasForeignKey(x => x.BranchId)
                .OnDelete(DeleteBehavior.Restrict);

            e.HasOne(x => x.Treatment)
                .WithMany(t => t.Bookings)
                .HasForeignKey(x => x.ServiceId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        model.Entity<ConsultationEntity>(e =>
        {
            e.ToTable("Consultations");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(40);
            e.Property(x => x.Name).HasMaxLength(100).IsRequired();
            e.Property(x => x.Phone).HasMaxLength(20).IsRequired();
            e.Property(x => x.Topic).HasMaxLength(200).IsRequired();
            e.Property(x => x.BranchId).HasMaxLength(64);
            e.Property(x => x.Message).HasMaxLength(500);
            e.HasIndex(x => x.Handled);
            e.HasIndex(x => x.CreatedAt);
            e.HasIndex(x => x.BranchId);
            e.HasOne(x => x.Branch)
                .WithMany()
                .HasForeignKey(x => x.BranchId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        model.Entity<PromotionEntity>(e =>
        {
            e.ToTable("Promotions");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(100);
            e.Property(x => x.Title).HasMaxLength(250).IsRequired();
            e.Property(x => x.Excerpt).HasMaxLength(500).IsRequired();
            e.Property(x => x.Image).HasMaxLength(300).IsRequired();
            e.Property(x => x.ValidUntil).HasMaxLength(10).IsRequired();
        });

        model.Entity<TestimonialEntity>(e =>
        {
            e.ToTable("Testimonials");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(40);
            e.Property(x => x.Name).HasMaxLength(120).IsRequired();
            e.Property(x => x.Location).HasMaxLength(150).IsRequired();
            e.Property(x => x.Text).HasMaxLength(1000).IsRequired();
            e.Property(x => x.Avatar).HasMaxLength(300).IsRequired();
            e.Property(x => x.Photo).HasMaxLength(300);
            e.Property(x => x.PhotoPos).HasMaxLength(64);
        });

        model.Entity<ArticleEntity>(e =>
        {
            e.ToTable("Articles");
            e.HasKey(x => x.Slug);
            e.Property(x => x.Slug).HasMaxLength(150);
            e.Property(x => x.Title).HasMaxLength(300).IsRequired();
            e.Property(x => x.Excerpt).HasMaxLength(600).IsRequired();
            e.Property(x => x.Image).HasMaxLength(300).IsRequired();
            e.Property(x => x.ImagePos).HasMaxLength(64);
            e.Property(x => x.Category).HasMaxLength(100).IsRequired();
            e.Property(x => x.Date).HasMaxLength(10).IsRequired();
            e.Property(x => x.Author).HasMaxLength(120).IsRequired();
            e.Property(x => x.IsActive).HasDefaultValue(true);
            e.Property(x => x.ShowOnHome).HasDefaultValue(true);
            e.Property(x => x.MetaTitle).HasMaxLength(250);
            e.Property(x => x.MetaDescription).HasMaxLength(500);
            e.HasIndex(x => x.Category);
            e.HasIndex(x => x.Date);
        });

        model.Entity<FaqEntity>(e =>
        {
            e.ToTable("Faqs");
            e.HasKey(x => x.Id);
            e.Property(x => x.Question).HasMaxLength(400).IsRequired();
            e.Property(x => x.Answer).HasMaxLength(2000).IsRequired();
        });

        model.Entity<AdminUserEntity>(e =>
        {
            e.ToTable("AdminUsers");
            e.HasKey(x => x.Id);
            e.Property(x => x.Username).HasMaxLength(64).IsRequired();
            e.Property(x => x.PasswordHash).HasMaxLength(400).IsRequired();
            e.Property(x => x.DisplayName).HasMaxLength(120).IsRequired();
            e.Property(x => x.Role).HasMaxLength(40).IsRequired();
            e.Property(x => x.BranchId).HasMaxLength(64);
            e.Property(x => x.IsActive).HasDefaultValue(true);
            e.HasIndex(x => x.Username).IsUnique();
            e.HasIndex(x => x.BranchId);
            e.HasOne(x => x.Branch)
                .WithMany()
                .HasForeignKey(x => x.BranchId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        model.Entity<EmailSettingEntity>(e =>
        {
            e.ToTable("EmailSettings");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).ValueGeneratedNever();
            e.Property(x => x.SmtpHost).HasMaxLength(200).IsRequired();
            e.Property(x => x.Username).HasMaxLength(200).IsRequired();
            e.Property(x => x.Password).HasMaxLength(400).IsRequired();
            e.Property(x => x.FromEmail).HasMaxLength(200).IsRequired();
            e.Property(x => x.FromName).HasMaxLength(120).IsRequired();
            e.Property(x => x.AdminNotificationEmail).HasMaxLength(200).IsRequired();
            e.Property(x => x.SiteUrl).HasMaxLength(200).IsRequired();
        });

        model.Entity<EmailLogEntity>(e =>
        {
            e.ToTable("EmailLogs");
            e.HasKey(x => x.Id);
            e.Property(x => x.BookingId).HasMaxLength(32);
            e.Property(x => x.BranchId).HasMaxLength(64);
            e.Property(x => x.Kind).HasMaxLength(40).IsRequired();
            e.Property(x => x.ToEmail).HasMaxLength(200).IsRequired();
            e.Property(x => x.Subject).HasMaxLength(300).IsRequired();
            e.Property(x => x.Status).HasMaxLength(20).IsRequired();
            e.Property(x => x.ErrorMessage).HasMaxLength(1000);
            e.HasIndex(x => x.BookingId);
            e.HasIndex(x => x.BranchId);
            e.HasIndex(x => x.CreatedAt);
        });

        model.Entity<SiteSettingEntity>(e =>
        {
            e.ToTable("SiteSettings");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).ValueGeneratedNever();
            e.Property(x => x.ConfigJson).IsRequired();
        });

        model.Entity<MediaAssetEntity>(e =>
        {
            e.ToTable("MediaAssets");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasMaxLength(64);
            e.Property(x => x.FileName).HasMaxLength(200).IsRequired();
            e.Property(x => x.Title).HasMaxLength(200).IsRequired();
            e.Property(x => x.Folder).HasMaxLength(40).IsRequired();
            e.Property(x => x.ContentType).HasMaxLength(64).IsRequired();
            e.Property(x => x.Data).IsRequired();
            e.Property(x => x.UploadedBy).HasMaxLength(64).IsRequired();
            e.HasIndex(x => x.Folder);
            e.HasIndex(x => x.CreatedAt);
        });
    }
}
