<?php

/*
 * Only the frontend origins listed in CORS_ALLOWED_ORIGINS may call the API from a browser
 * (comma-separated, exact scheme + host + port). Nothing is hard-coded: production sets the real site,
 * local .env sets http://localhost:5173. An empty or missing value allows no cross-origin browser calls.
 */
return [
    'paths' => ['api/*'],
    'allowed_methods' => ['*'],
    'allowed_origins' => array_values(array_filter(
        array_map(fn (string $origin) => rtrim(trim($origin), '/'), explode(',', (string) env('CORS_ALLOWED_ORIGINS', ''))),
        fn (string $origin) => $origin !== '',
    )),
    'allowed_origins_patterns' => [],
    'allowed_headers' => ['*'],
    'exposed_headers' => [],
    'max_age' => 0,
    // The API uses Bearer tokens, not cookies, so browsers never need to send credentials cross-origin.
    'supports_credentials' => false,
];
