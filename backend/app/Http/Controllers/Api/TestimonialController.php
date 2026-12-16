<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Testimonial;

class TestimonialController extends Controller
{
    public function index()
    {
        return response()->json([
            'testimonials' => Testimonial::query()
                ->where('is_published', true)
                ->orderBy('type')
                ->orderBy('sort_order')
                ->orderByDesc('id')
                ->get(),
        ]);
    }
}
