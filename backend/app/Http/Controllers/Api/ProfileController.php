<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\PhoneNumber;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ProfileController extends Controller
{
    public function update(Request $request)
    {
        $user = $request->user();
        $request->merge([
            'email' => strtolower(trim((string) $request->input('email'))),
            'phone' => PhoneNumber::normalize($request->input('phone')),
        ]);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'phone' => ['required', 'regex:/^01[0125][0-9]{8}$/', Rule::unique('users', 'phone')->ignore($user->id)],
        ], [
            'name.required' => 'من فضلك اكتب الاسم.',
            'name.max' => 'الاسم يجب ألا يزيد عن 255 حرفًا.',
            'email.required' => 'من فضلك اكتب البريد الإلكتروني.',
            'email.email' => 'من فضلك اكتب بريدًا إلكترونيًا صحيحًا.',
            'email.unique' => 'البريد الإلكتروني مسجل بالفعل.',
            'phone.required' => 'من فضلك اكتب رقم الموبايل.',
            'phone.regex' => 'رقم الموبايل غير صحيح. اكتب 10 أرقام بعد كود مصر +20.',
            'phone.unique' => 'رقم الموبايل مسجل بالفعل.',
        ]);

        $user->update($data);

        return response()->json([
            'message' => 'تم تحديث بيانات الحساب بنجاح.',
            'user' => $user->fresh(),
        ]);
    }

    public function updatePassword(Request $request)
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ], [
            'current_password.required' => 'من فضلك اكتب كلمة السر الحالية.',
            'password.required' => 'من فضلك اكتب كلمة السر الجديدة.',
            'password.min' => 'كلمة السر الجديدة يجب ألا تقل عن 8 حروف أو أرقام.',
            'password.confirmed' => 'تأكيد كلمة السر الجديدة غير مطابق.',
        ]);

        $user = $request->user();
        if (! Hash::check($data['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['كلمة السر الحالية غير صحيحة.'],
            ]);
        }

        $user->update(['password' => $data['password']]);

        $currentTokenId = $user->currentAccessToken()?->id;
        if ($currentTokenId) {
            $user->tokens()->where('id', '!=', $currentTokenId)->delete();
        }

        return response()->json(['message' => 'تم تغيير كلمة السر بنجاح.']);
    }
}
