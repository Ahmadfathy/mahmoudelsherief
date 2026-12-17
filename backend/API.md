# Studio Photo API

Laravel 12 API secured with Sanctum bearer tokens. All endpoints are prefixed with `/api/v1` and return JSON.

## Service layer

Business logic is isolated in `app/Services`:

- `AuthService`: registration, login, logout, and token creation.
- `CourseAccessService`: central paid-course authorization.
- `CourseCatalogService`: public and student course retrieval.
- `CourseManagementService`: admin course and unit operations.
- `LessonService`: lessons, resources, and private video storage.
- `SubscriptionService`: student requests and admin approval/rejection.
- `PaymentService`: payment submission, verification, and access activation.
- `ProgressService`: lesson progress and completion.
- `MediaService`: authorized video, resource, and receipt delivery.
- `UserService`: admin user management.
- `DashboardService`: admin statistics.
- `SiteSettingsService`: key-value site settings (GTM id, tracking switch), cached for 60 seconds and cleared on save.

Controllers contain request validation and HTTP responses only. Services are resolved automatically through Laravel's container.

## Local setup

```bash
composer install
php artisan migrate
php artisan storage:link
php artisan app:create-admin
php artisan serve
```

Send authenticated requests with:

```http
Accept: application/json
Authorization: Bearer YOUR_TOKEN
```

## Public and authentication

- `GET /api/v1/health`
- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/logout`
- `GET /api/v1/me`
- `GET /api/v1/courses`
- `GET /api/v1/courses/{slug}`
- `GET /api/v1/settings/public`: only settings with `is_public = true`, e.g. `{"gtm_container_id": "GTM-XXXX" | null, "tracking_enabled": false}`

Registration requires `name`, `email`, `phone`, `password`, and `password_confirmation`. Login requires `phone` and `password` and returns a Sanctum bearer token. Egyptian formats such as `010...`, `+2010...`, and `002010...` are normalized before authentication.

Sanctum tokens are scoped with either `role:student` or `role:admin`. The `user` object returned by `GET /api/v1/me` uses the role scoped to the presented token and matches the normalized user object returned by login.

## Student

- `GET /api/v1/my-courses`
- `GET /api/v1/my-courses/{slug}`
- `GET|POST /api/v1/subscriptions`
- `GET|POST /api/v1/payments`
- `GET /api/v1/courses/{course}/progress`
- `PUT /api/v1/lessons/{lesson}/progress`
- `GET /api/v1/lessons/{lesson}/video`
- `GET /api/v1/lesson-resources/{resource}/download`

Payment methods are `vodafone_cash` and `instapay`. Receipts accept JPG, PNG, WebP, or PDF up to 5 MB.

## Admin

Admin endpoints require both `auth:sanctum` and the `admin` role.

- Dashboard: `/api/v1/admin/dashboard`
- Course CRUD: `/api/v1/admin/courses`
- Units: `/api/v1/admin/courses/{course}/units`
- Lessons: `/api/v1/admin/units/{unit}/lessons`
- Subscriptions: `/api/v1/admin/subscriptions`
- Payments: `/api/v1/admin/payments`
- Users: `/api/v1/admin/users`
- Settings: `GET|PATCH /api/v1/admin/settings`. PATCH takes `{"settings": {"gtm_container_id": "GTM-XXXX" | null, "tracking_enabled": true}}`; other keys are ignored, and an invalid GTM id returns 422 and saves nothing.

Verifying a payment automatically approves or creates the related course subscription. Uploaded course videos, lesson resource files and payment receipts are stored privately (`private_uploads` disk, `storage/app/private`) and served only after authorization checks. Videos support HTTP Range requests for seeking.

## Tests

```bash
php artisan test
vendor/bin/pint --test
```

## Backlog

- Design guest checkout support for `POST /api/v1/payments` and `POST /api/v1/discount-codes/validate`. This must define guest identity/contact data, payment ownership and later account linking, rate limiting, abuse protection, and receipt access before removing Sanctum authentication from either endpoint.
