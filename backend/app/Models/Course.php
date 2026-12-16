<?php

namespace App\Models;

use App\Support\PublicMediaUrl;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Storage;

class Course extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = ['title', 'slug', 'subtitle', 'description', 'cover_image', 'price', 'discounted_price', 'currency', 'requires_subscription', 'is_published', 'instructor_name', 'instructor_title', 'instructor_bio', 'sort_order', 'created_by'];

    protected $appends = ['cover_image_url', 'effective_price'];

    protected function casts(): array
    {
        return ['price' => 'decimal:2', 'discounted_price' => 'decimal:2', 'requires_subscription' => 'boolean', 'is_published' => 'boolean'];
    }

    public function effectivePrice(): float
    {
        return round((float) ($this->discounted_price ?? $this->price ?? 0), 2);
    }

    public function getEffectivePriceAttribute(): float
    {
        return $this->effectivePrice();
    }

    public function getCoverImageUrlAttribute(): ?string
    {
        if (! $this->cover_image) {
            return null;
        }

        $disk = Storage::disk('public_uploads')->exists($this->cover_image)
            ? 'public_uploads'
            : 'public';

        return PublicMediaUrl::make(
            $this->cover_image,
            $disk === 'public_uploads' ? 'uploads' : 'storage'
        );
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function units(): HasMany
    {
        // `id` breaks ties: units created before reordering existed all share sort_order 0.
        return $this->hasMany(CourseUnit::class)->orderBy('sort_order')->orderBy('id');
    }

    public function subscriptions(): HasMany
    {
        return $this->hasMany(Subscription::class);
    }

    public function lessons(): HasManyThrough
    {
        return $this->hasManyThrough(Lesson::class, CourseUnit::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }
}
