<?php

return [
    'fonnte' => [
        'url' => env('FONNTE_API_URL', 'https://api.fonnte.com/send'),
        'token' => env('FONNTE_API_TOKEN'),
        'delay_ms' => (int) env('WA_SEND_DELAY_MS', 800),
    ],
];
