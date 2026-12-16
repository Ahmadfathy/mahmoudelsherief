<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\AccountIdentity;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class ProfileController extends Controller
{
    public function update(Request $request)
    {
        $user = $request->user();
        AccountIdentity::prepare($request);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => AccountIdentity::emailRules($user->id),
            'phone' => AccountIdentity::phoneRules($user->id),
        ], [
            'name.required' => 'من فضلك اكتب الاسم.',
            'name.max' => 'الاسم يجب ألا يزيد عن 255 حرفًا.',
            ...AccountIdentity::messages(),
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
