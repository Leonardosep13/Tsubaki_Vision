using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace backend.Migrations
{
    /// <inheritdoc />
    public partial class FixPredictionColumns : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "Syntoms",
                table: "Predictions",
                newName: "Symptoms");

            migrationBuilder.RenameColumn(
                name: "AddtionalInfo",
                table: "Predictions",
                newName: "AdditionalInfo");

            migrationBuilder.AlterColumn<string>(
                name: "AiFeedback",
                table: "Predictions",
                type: "text",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "jsonb");

            migrationBuilder.AddColumn<int>(
                name: "Age",
                table: "Predictions",
                type: "integer",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Age",
                table: "Predictions");

            migrationBuilder.RenameColumn(
                name: "Symptoms",
                table: "Predictions",
                newName: "Syntoms");

            migrationBuilder.RenameColumn(
                name: "AdditionalInfo",
                table: "Predictions",
                newName: "AddtionalInfo");

            migrationBuilder.AlterColumn<string>(
                name: "AiFeedback",
                table: "Predictions",
                type: "jsonb",
                nullable: false,
                oldClrType: typeof(string),
                oldType: "text");
        }
    }
}
