<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('courses')->where('price', '<=', 0)->update(['requires_subscription' => false]);
    }

    public function down(): void
    {
        // This data correction is intentionally not reversed.
    }
};
