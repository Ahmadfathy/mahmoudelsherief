<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Queued: Mail::send() only pushes a job, so a slow or failing SMTP server never blocks a request or holds a
 * DB transaction open. Needs a queue worker in production (see the production checklist).
 * Encrypted (APP_KEY): otherwise the plain code would sit in jobs.payload, and stay in failed_jobs.
 */
class OtpCodeMail extends Mailable implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable, SerializesModels;

    /** Delivery attempts before the job lands in failed_jobs. */
    public int $tries = 3;

    /** Seconds between attempts. */
    public array $backoff = [10, 30];

    /** A code expires after a few minutes; a much later delivery would only confuse. */
    public int $timeout = 30;

    public function __construct(
        public readonly string $code,
        public readonly string $purpose,
        public readonly int $expiresMinutes,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: $this->purpose === 'registration' ? 'كود تفعيل حسابك' : 'كود استعادة كلمة المرور');
    }

    public function content(): Content
    {
        return new Content(view: 'emails.otp-code');
    }
}
