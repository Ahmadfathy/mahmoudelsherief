<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Support\AccountIdentity;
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
            'email' => AccountIdentity::normalizeEmail($this->option('email') ?: $this->ask('Administrator email')),
            'phone' => AccountIdentity::normalizePhone($this->option('phone') ?: $this->ask('Administrator mobile number')),
            'password' => $this->option('password') ?: $this->secret('Administrator password'),
        ];

        // Creates the admin, or promotes the existing account with this email. The phone must not belong to a
        // different account (before, that crashed on the DB unique index instead of a clear error).
        $existingId = User::query()->where('email', $data['email'])->value('id');
        $validator = Validator::make($data, [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email:strict', 'max:255'],
            'phone' => AccountIdentity::phoneRules($existingId),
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
