<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('payments', function (Blueprint $table): void {
            $table->foreignId('discount_code_id')->nullable()->after('subscription_id')->constrained()->nullOnDelete();
            $table->decimal('original_amount', 12, 2)->nullable()->after('amount');
            $table->decimal('discount_amount', 12, 2)->default(0)->after('original_amount');
        });
    }

    public function down(): void
    {
        Schema::table('payments', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('discount_code_id');
            $table->dropColumn(['original_amount', 'discount_amount']);
        });
    }
};
