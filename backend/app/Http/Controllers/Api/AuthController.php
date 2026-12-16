<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuthService;
use App\Services\EmailOtpService;
use App\Support\PhoneNumber;
use Illuminate\Http\Request;

class AuthController extends Controller
{
    public function register(Request $request, AuthService $service)
    {
        $request->merge(['phone' => PhoneNumber::normalize($request->input('phone'))]);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['required', 'regex:/^01[0125][0-9]{8}$/', 'unique:users,phone'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ], [
            'name.required' => 'من فضلك اكتب الاسم.',
            'name.max' => 'الاسم يجب ألا يزيد عن 255 حرفًا.',
            'email.required' => 'من فضلك اكتب البريد الإلكتروني.',
            'email.email' => 'من فضلك اكتب بريدًا إلكترونيًا صحيحًا.',
            'email.unique' => 'البريد الإلكتروني مسجل بالفعل.',
            'phone.required' => 'من فضلك اكتب رقم الموبايل.',
            'phone.regex' => 'رقم الموبايل غير صحيح. اكتب 10 أرقام بعد كود مصر +20.',
            'phone.unique' => 'رقم الموبايل مسجل بالفعل.',
            'password.required' => 'من فضلك اكتب كلمة السر.',
            'password.min' => 'كلمة السر يجب ألا تقل عن 8 حروف أو أرقام.',
            'password.confirmed' => 'تأكيد كلمة السر غير مطابق.',
        ]);

        return response()->json([
            'message' => config('otp.email_enabled')
                ? 'تم إنشاء الحساب وإرسال كود التحقق إلى بريدك الإلكتروني.'
                : 'تم إنشاء الحساب. استخدم كود التحقق التجريبي 00000.',
            ...$service->register($data),
        ], 201);
    }

    public function verifyRegistration(Request $request, AuthService $service)
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'otp' => ['required', 'digits:5'],
            'device_name' => ['nullable', 'string', 'max:100'],
        ], [
            'email.required' => 'البريد الإلكتروني مطلوب.',
            'email.email' => 'البريد الإلكتروني غير صحيح.',
            'otp.required' => 'من فضلك اكتب كود التحقق.',
            'otp.digits' => 'كود التحقق يجب أن يكون 5 أرقام.',
        ]);

        return response()->json([
            'message' => 'تم تفعيل الحساب بنجاح.',
            ...$service->verifyRegistration($data),
        ]);
    }

    public function resendRegistrationOtp(Request $request, EmailOtpService $otp)
    {
        $data = $request->validate(['email' => ['required', 'email']]);
        $email = strtolower(trim($data['email']));
        $user = User::query()->where('email', $email)->where('role', 'student')->first();

        if ($user && ! $user->email_verified_at) {
            $otp->issue($email, 'registration');
        }

        return response()->json([
            'message' => config('otp.email_enabled') ? 'تم إرسال كود جديد.' : 'الكود التجريبي هو 00000.',
        ]);
    }

    public function login(Request $request, AuthService $service)
    {
        $request->merge(['phone' => PhoneNumber::normalize($request->input('phone'))]);
        $data = $request->validate([
            'phone' => ['required', 'regex:/^01[0125][0-9]{8}$/'],
            'password' => ['required', 'string'],
            'device_name' => ['nullable', 'string', 'max:100'],
            'login_as' => ['nullable', 'in:student,admin'],
        ], [
            'phone.required' => 'من فضلك اكتب رقم الموبايل.',
            'phone.regex' => 'رقم الموبايل غير صحيح. اكتب 10 أرقام بعد كود مصر +20.',
            'password.required' => 'من فضلك اكتب كلمة السر.',
            'login_as.in' => 'نوع تسجيل الدخول غير صحيح.',
        ]);

        return response()->json($service->login($data));
    }

    public function logout(Request $request, AuthService $service)
    {
        $service->logout($request->user());

        return response()->json(['message' => 'Logged out successfully.']);
    }

    public function me(Request $request)
    {
        return response()->json(['user' => $request->user()->sessionPayload()]);
    }
}
