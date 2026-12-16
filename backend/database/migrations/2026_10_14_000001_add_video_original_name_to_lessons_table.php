<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('lessons', function (Blueprint $table): void {
            $table->string('video_original_name')->nullable()->after('video_path');
        });

        DB::table('lessons')
            ->whereNotNull('video_path')
            ->get(['id', 'video_path'])
            ->each(function (object $lesson): void {
                DB::table('lessons')->where('id', $lesson->id)->update([
                    'video_original_name' => basename($lesson->video_path),
                ]);
            });
    }

    public function down(): void
    {
        Schema::table('lessons', function (Blueprint $table): void {
            $table->dropColumn('video_original_name');
        });
    }
};
