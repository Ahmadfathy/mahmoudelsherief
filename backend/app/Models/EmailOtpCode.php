<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EmailOtpCode extends Model
{
    protected $fillable = [
        'email', 'purpose', 'code_hash', 'attempts', 'expires_at',
        'last_sent_at', 'sends_today', 'sends_today_resets_at',
    ];

    protected function casts(): array
    {
        return [
            'expires_at' => 'datetime',
            'attempts' => 'integer',
            'last_sent_at' => 'datetime',
            'sends_today' => 'integer',
            'sends_today_resets_at' => 'datetime',
        ];
    }
}
