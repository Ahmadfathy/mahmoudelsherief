<?php

namespace App\Models;

use App\Support\PublicMediaUrl;
use Illuminate\Database\Eloquent\Model;

class Testimonial extends Model
{
    protected $fillable = [
        'type',
        'title',
        'customer_name',
        'file_path',
        'is_published',
        'sort_order',
    ];

    protected $appends = ['file_url'];

    protected function casts(): array
    {
        return [
            'is_published' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function getFileUrlAttribute(): string
    {
        return PublicMediaUrl::make($this->file_path);
    }
}
