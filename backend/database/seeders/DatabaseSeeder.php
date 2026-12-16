<?php

namespace Database\Seeders;

use App\Models\User;
use App\Support\PhoneNumber;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        if (! env('ADMIN_EMAIL') || ! env('ADMIN_PHONE') || ! env('ADMIN_PASSWORD')) {
            return;
        }

        User::updateOrCreate(
            ['email' => env('ADMIN_EMAIL')],
            [
                'name' => env('ADMIN_NAME', 'Administrator'),
                'phone' => PhoneNumber::normalize(env('ADMIN_PHONE')),
                'password' => env('ADMIN_PASSWORD'),
                'role' => 'admin',
                'status' => 'active',
            ]
        );
    }
}
