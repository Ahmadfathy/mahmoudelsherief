<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Support\PhoneNumber;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;

class CreateAdminUser extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'app:create-admin
                            {--name= : Administrator name}
                            {--email= : Administrator email}
                            {--phone= : Administrator mobile number}
                            {--password= : Administrator password}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Create or promote a user to administrator';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $data = [
            'name' => $this->option('name') ?: $this->ask('Administrator name'),
            'email' => strtolower($this->option('email') ?: $this->ask('Administrator email')),
            'phone' => PhoneNumber::normalize($this->option('phone') ?: $this->ask('Administrator mobile number')),
            'password' => $this->option('password') ?: $this->secret('Administrator password'),
        ];

        $validator = Validator::make($data, [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'phone' => ['required', 'regex:/^01[0125][0-9]{8}$/'],
            'password' => ['required', 'string', 'min:8'],
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return self::FAILURE;
        }

        $user = User::updateOrCreate(
            ['email' => $data['email']],
            ['name' => $data['name'], 'phone' => $data['phone'], 'password' => $data['password'], 'role' => 'admin', 'status' => 'active']
        );

        $user->tokens()->delete();
        $this->info('Administrator account is ready.');

        return self::SUCCESS;
    }
}
