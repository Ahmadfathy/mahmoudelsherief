<?php

namespace App\Support;

class PublicMediaUrl
{
    public static function make(string $path, string $directory = 'uploads'): string
    {
        $baseUrl = app()->bound('request')
            ? request()->getSchemeAndHttpHost()
            : rtrim((string) config('app.url'), '/');

        return rtrim($baseUrl, '/').'/'.trim($directory, '/').'/'.ltrim($path, '/');
    }
}
