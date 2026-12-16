<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\UserService;
use App\Support\PhoneNumber;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class UserController extends Controller
{
    public function store(Request $request, UserService $service)
    {
        $request->merge(['phone' => PhoneNumber::normalize($request->input('phone'))]);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'phone' => ['required', 'regex:/^01[0125][0-9]{8}$/', 'unique:users,phone'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'status' => ['sometimes', Rule::in(['active', 'suspended'])],
            'course_id' => ['nullable', 'integer', 'exists:courses,id'],
            'starts_at' => ['nullable', 'date'],
            'expires_at' => ['nullable', 'date', Rule::when($request->filled('starts_at'), ['after:starts_at'], ['after:now'])],
        ], [
            'name.required' => 'من فضلك اكتب اسم المشترك.',
            'email.required' => 'من فضلك اكتب البريد الإلكتروني.',
            'email.email' => 'من فضلك اكتب بريدًا إلكترونيًا صحيحًا.',
            'email.unique' => 'البريد الإلكتروني مسجل بالفعل.',
            'phone.required' => 'من فضلك اكتب رقم الموبايل.',
            'phone.regex' => 'رقم الموبايل غير صحيح.',
            'phone.unique' => 'رقم الموبايل مسجل بالفعل.',
            'password.required' => 'من فضلك اكتب كلمة السر.',
            'password.min' => 'كلمة السر يجب ألا تقل عن 8 حروف أو أرقام.',
            'password.confirmed' => 'تأكيد كلمة السر غير مطابق.',
            'course_id.exists' => 'الكورس المحدد غير موجود.',
            'expires_at.after' => 'تاريخ انتهاء الاشتراك يجب أن يكون بعد تاريخ البداية.',
        ]);

        return response()->json([
            'message' => 'تمت إضافة المشترك بنجاح.',
            ...$service->createStudent($request->user(), $data),
        ], 201);
    }

    public function index(Request $request, UserService $service)
    {
        return response()->json($service->list(
            $request->string('role')->toString() ?: null,
            $request->string('status')->toString() ?: null,
            $request->string('search')->toString() ?: null,
            $request->string('subscription_status')->toString() ?: null,
        ));
    }

    public function update(Request $request, User $user, UserService $service)
    {
        $data = $request->validate([
            'role' => ['sometimes', Rule::in(['admin', 'student'])],
            'status' => ['sometimes', Rule::in(['active', 'suspended'])],
        ]);

        return response()->json(['message' => 'User updated.', 'user' => $service->updateByAdmin($request->user(), $user, $data)]);
    }

    public function destroy(Request $request, User $user, UserService $service)
    {
        $service->deleteStudent($request->user(), $user);

        return response()->json(['message' => 'تم حذف المشترك نهائيًا.']);
    }
}
