<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Testimonial;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class TestimonialController extends Controller
{
    public function index()
    {
        return response()->json([
            'testimonials' => Testimonial::query()
                ->orderBy('type')
                ->orderBy('sort_order')
                ->orderByDesc('id')
                ->get(),
        ]);
    }

    public function store(Request $request)
    {
        $data = $this->validated($request);
        $data['file_path'] = $request->file('file')->store('testimonials/'.$data['type'], 'public_uploads');
        $testimonial = Testimonial::create($data);

        return response()->json([
            'message' => 'تم رفع رأي العميل بنجاح.',
            'testimonial' => $testimonial,
        ], 201);
    }

    public function update(Request $request, Testimonial $testimonial)
    {
        $data = $this->validated($request, $testimonial);
        if ($request->hasFile('file')) {
            Storage::disk('public_uploads')->delete($testimonial->file_path);
            $data['file_path'] = $request->file('file')->store('testimonials/'.$data['type'], 'public_uploads');
        }
        $testimonial->update($data);

        return response()->json([
            'message' => 'تم تحديث رأي العميل بنجاح.',
            'testimonial' => $testimonial->fresh(),
        ]);
    }

    public function destroy(Testimonial $testimonial)
    {
        Storage::disk('public_uploads')->delete($testimonial->file_path);
        $testimonial->delete();

        return response()->json(['message' => 'تم حذف رأي العميل بنجاح.']);
    }

    private function validated(Request $request, ?Testimonial $testimonial = null): array
    {
        $type = $request->input('type', $testimonial?->type);
        $fileRules = match ($type) {
            'image' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
            'video' => ['file', 'mimetypes:video/mp4,video/webm,video/quicktime', 'max:512000'],
            'audio' => ['file', 'mimes:mp3,wav,m4a,aac,ogg', 'max:20480'],
            default => ['file'],
        };

        return $request->validate([
            'type' => ['required', 'in:image,video,audio'],
            'title' => ['nullable', 'string', 'max:255'],
            'customer_name' => ['nullable', 'string', 'max:255'],
            'file' => [$testimonial ? 'nullable' : 'required', ...$fileRules],
            'is_published' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer', 'min:0'],
        ], [
            'type.required' => 'اختر نوع رأي العميل.',
            'type.in' => 'نوع رأي العميل غير صحيح.',
            'file.required' => 'اختر الملف الذي تريد رفعه.',
            'file.image' => 'ملف الصورة غير صالح.',
            'file.mimes' => 'صيغة الملف غير مدعومة لهذا النوع.',
            'file.mimetypes' => 'صيغة الفيديو غير مدعومة. استخدم MP4 أو WebM أو MOV.',
            'file.max' => 'حجم الملف أكبر من الحد المسموح.',
        ]);
    }
}
