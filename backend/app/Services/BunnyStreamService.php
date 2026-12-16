<?php

namespace App\Services;

class BunnyStreamService
{
    public function normalizeEmbed(string $input): ?string
    {
        $value = trim(str_replace('\\', '', html_entity_decode($input, ENT_QUOTES | ENT_HTML5)));
        if (preg_match('/<iframe\b[^>]*\bsrc\s*=\s*["\']([^"\']+)["\']/i', $value, $match)) {
            $value = $match[1];
        }

        $parts = parse_url($value);
        if (! is_array($parts) || strtolower($parts['host'] ?? '') !== 'player.mediadelivery.net') {
            return null;
        }

        if (! preg_match('#^/embed/(\d+)/([a-f0-9-]{36})/?$#i', $parts['path'] ?? '', $match)) {
            return null;
        }

        $configuredLibrary = (string) config('services.bunny_stream.library_id', '');
        if ($configuredLibrary !== '' && $configuredLibrary !== $match[1]) {
            return null;
        }

        parse_str($parts['query'] ?? '', $query);
        unset($query['token'], $query['expires']);
        $query['autoplay'] = 'false';
        $query['muted'] = 'false';

        $url = 'https://player.mediadelivery.net/embed/'.$match[1].'/'.strtolower($match[2]);

        return $url.'?'.http_build_query($query, '', '&', PHP_QUERY_RFC3986);
    }

    public function isEmbedUrl(string $url): bool
    {
        return $this->normalizeEmbed($url) !== null;
    }

    public function signedEmbedUrl(string $url): string
    {
        $normalized = $this->normalizeEmbed($url);
        if (! $normalized) {
            return $url;
        }

        $tokenKey = (string) config('services.bunny_stream.token_key', '');
        if ($tokenKey === '') {
            return $normalized;
        }

        preg_match('#/embed/\d+/([a-f0-9-]{36})#i', $normalized, $match);
        $videoId = $match[1] ?? '';
        if ($videoId === '') {
            return $normalized;
        }

        $expires = now()->addSeconds((int) config('services.bunny_stream.token_ttl', 14400))->timestamp;
        $token = hash('sha256', $tokenKey.$videoId.$expires);
        $separator = str_contains($normalized, '?') ? '&' : '?';

        return $normalized.$separator.http_build_query(['token' => $token, 'expires' => $expires]);
    }
}
