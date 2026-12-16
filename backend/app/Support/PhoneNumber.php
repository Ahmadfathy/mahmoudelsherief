<?php

namespace App\Support;

class PhoneNumber
{
    /** Arabic-Indic (٠-٩) and Eastern Arabic / Persian (۰-۹) digits, as typed on Arabic keyboards. */
    private const LOCALIZED_DIGITS = [
        '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
        '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
    ];

    /**
     * The one stored form of an Egyptian mobile number: 01XXXXXXXXX.
     * Accepts Arabic digits, spaces/dashes/brackets, and the +20 / 0020 / 20 country-code forms.
     * Anything it can't map is returned as bare digits, and the 01[0125]… validation rule rejects it.
     */
    public static function normalize(?string $phone): string
    {
        $phone = strtr($phone ?? '', self::LOCALIZED_DIGITS);
        // Before this mapping, Arabic digits were stripped as "non-digits", so the number came out empty.
        $digits = preg_replace('/\D+/', '', $phone) ?? '';

        if (str_starts_with($digits, '0020')) {
            $digits = substr($digits, 4);
        } elseif (str_starts_with($digits, '20') && strlen($digits) === 12) {
            $digits = substr($digits, 2);
        }

        if (strlen($digits) === 10 && str_starts_with($digits, '1')) {
            $digits = '0'.$digits;
        }

        return $digits;
    }
}
