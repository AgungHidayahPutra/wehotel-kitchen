
<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Gateway Claim Configuration
    |--------------------------------------------------------------------------
    */

    'claim_enabled' => env(
        'PRINT_GATEWAY_CLAIM_ENABLED',
        false
    ),

    /*
    |--------------------------------------------------------------------------
    | Registered Print Gateways
    |--------------------------------------------------------------------------
    */

    'gateways' => [

        'RESTO-PC-01' => [

            'destination' => 'resto',

            'token_hash' => env(
                'PRINT_GATEWAY_RESTO_TOKEN_HASH'
            ),

            'driver_mode' => env(
                'PRINT_GATEWAY_RESTO_DRIVER_MODE',
                'simulation'
            ),

            'printer_name' => env(
                'PRINT_GATEWAY_RESTO_PRINTER_NAME'
            ) ?: null,

            'columns' => (int) env(
                'PRINT_GATEWAY_RESTO_COLUMNS',
                48
            ),
        ],

        'KITCHEN-PC-01' => [

            'destination' => 'kitchen',

            'token_hash' => env(
                'PRINT_GATEWAY_KITCHEN_TOKEN_HASH'
            ),

            'driver_mode' => env(
                'PRINT_GATEWAY_KITCHEN_DRIVER_MODE',
                'simulation'
            ),

            'printer_name' => env(
                'PRINT_GATEWAY_KITCHEN_PRINTER_NAME'
            ) ?: null,

            'columns' => (int) env(
                'PRINT_GATEWAY_KITCHEN_COLUMNS',
                48
            ),
        ],
    ],
];
