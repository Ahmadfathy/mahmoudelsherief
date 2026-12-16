<?php

namespace App\Models;

use App\Support\PublicMediaUrl;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Lesson extends Model
{
    use HasFactory;

    protected $fillable = ['course_unit_id', 'title', 'slug', 'description', 'video_type', 'video_url', 'video_path', 'video_original_name', 'thumbnail_image', 'duration_seconds', 'is_preview', 'is_published', 'sort_order'];

    protected $appends = ['thumbnail_image_url'];

    protected function casts(): array
    {
        return ['is_preview' => 'boolean', 'is_published' => 'boolean'];
    }

    public function getThumbnailImageUrlAttribute(): ?string
    {
        return $this->thumbnail_image
            ? PublicMediaUrl::make($this->thumbnail_image)
            : null;
    }

    public function unit(): BelongsTo
    {
        return $this->belongsTo(CourseUnit::class, 'course_unit_id');
    }

    public function resources(): HasMany
    {
        return $this->hasMany(LessonResource::class)->orderBy('sort_order');
    }

    public function progress(): HasMany
    {
        return $this->hasMany(LessonProgress::class);
    }
}
