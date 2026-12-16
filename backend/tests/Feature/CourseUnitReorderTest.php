<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\CourseUnit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CourseUnitReorderTest extends TestCase
{
    use RefreshDatabase;

    private Course $course;

    /** @var array<int, int> unit ids in their original order */
    private array $ids;

    protected function setUp(): void
    {
        parent::setUp();
        $this->course = Course::create(['title' => 'Main', 'slug' => 'main', 'is_published' => true]);
        $this->ids = collect(['A', 'B', 'C', 'D'])
            ->map(fn (string $title, int $i) => $this->course->units()->create(['title' => $title, 'sort_order' => $i])->id)
            ->all();
    }

    private function actAsAdmin(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']), ['role:admin']);
    }

    private function reorder(array $unitIds, ?Course $course = null)
    {
        return $this->putJson('/api/v1/admin/courses/'.($course ?? $this->course)->id.'/units/reorder', ['unit_ids' => $unitIds]);
    }

    /** @return array<int, string> titles in sort order */
    private function titles(): array
    {
        return $this->course->units()->pluck('title')->all();
    }

    public function test_admin_can_reorder_units_and_gets_them_back_sorted(): void
    {
        $this->actAsAdmin();
        [$a, $b, $c, $d] = $this->ids;

        $response = $this->reorder([$d, $b, $a, $c])->assertOk()
            ->assertJsonPath('message', 'تم حفظ ترتيب الوحدات.')
            ->assertJsonCount(4, 'units');

        $this->assertSame([$d, $b, $a, $c], array_column($response->json('units'), 'id'));
        $this->assertSame(['D', 'B', 'A', 'C'], $this->titles());
        $this->assertSame([0, 1, 2, 3], CourseUnit::whereIn('id', [$d, $b, $a, $c])->orderBy('sort_order')->pluck('sort_order')->all());
        $this->assertSame(0, CourseUnit::find($d)->sort_order);
        $this->assertSame(3, CourseUnit::find($c)->sort_order);
    }

    public function test_unit_of_another_course_is_rejected_and_nothing_changes(): void
    {
        $this->actAsAdmin();
        $other = Course::create(['title' => 'Other', 'slug' => 'other', 'is_published' => true]);
        $foreign = $other->units()->create(['title' => 'X', 'sort_order' => 0])->id;
        [$a, $b, $c, $d] = $this->ids;

        $this->reorder([$d, $c, $b, $foreign])->assertUnprocessable()
            ->assertJsonPath('errors.unit_ids.0', 'بعض الوحدات لا تنتمي إلى هذا الكورس.');

        $this->assertSame(['A', 'B', 'C', 'D'], $this->titles());
        $this->assertSame(0, CourseUnit::find($foreign)->sort_order);
    }

    public function test_incomplete_or_stale_list_is_rejected_and_nothing_changes(): void
    {
        $this->actAsAdmin();
        [$a, $b, $c, $d] = $this->ids;

        // A unit added in another tab is missing from this list.
        $this->reorder([$c, $b, $a])->assertUnprocessable()
            ->assertJsonPath('errors.unit_ids.0', 'قائمة الوحدات تغيّرت. حدّث الصفحة وحاول مرة أخرى.');
        // Duplicates.
        $this->reorder([$a, $a, $b, $c])->assertUnprocessable()->assertJsonValidationErrors('unit_ids.1');

        $this->assertSame(['A', 'B', 'C', 'D'], $this->titles());
    }

    public function test_missing_or_empty_unit_ids_is_422(): void
    {
        $this->actAsAdmin();

        $this->putJson('/api/v1/admin/courses/'.$this->course->id.'/units/reorder', [])
            ->assertUnprocessable()->assertJsonPath('errors.unit_ids.0', 'ترتيب الوحدات مطلوب.');
        $this->reorder([])->assertUnprocessable()->assertJsonPath('errors.unit_ids.0', 'ترتيب الوحدات مطلوب.');
        $this->reorder(['abc'])->assertUnprocessable()->assertJsonValidationErrors('unit_ids.0');
    }

    public function test_non_admin_is_forbidden_and_guest_is_unauthorized(): void
    {
        $this->reorder(array_reverse($this->ids))->assertUnauthorized();

        Sanctum::actingAs(User::factory()->create(['role' => 'student']), ['role:student']);
        $this->reorder(array_reverse($this->ids))->assertForbidden();

        $this->assertSame(['A', 'B', 'C', 'D'], $this->titles());
    }

    public function test_reorder_route_is_not_swallowed_by_the_unit_update_route(): void
    {
        $this->actAsAdmin();
        // PUT .../units/{unit} still updates a unit; PUT .../units/reorder reaches reorder().
        $this->putJson('/api/v1/admin/courses/'.$this->course->id.'/units/'.$this->ids[0], ['title' => 'A2'])->assertOk();
        $this->reorder(array_reverse($this->ids))->assertOk();
        $this->assertSame(['D', 'C', 'B', 'A2'], $this->titles());
    }

    public function test_a_unit_added_after_reordering_goes_to_the_end(): void
    {
        $this->actAsAdmin();
        $this->reorder(array_reverse($this->ids))->assertOk(); // D C B A, sort_order 0..3

        $this->postJson('/api/v1/admin/courses/'.$this->course->id.'/units', ['title' => 'E'])->assertCreated()
            ->assertJsonPath('unit.sort_order', 4);
        $this->assertSame(['D', 'C', 'B', 'A', 'E'], $this->titles());
    }

    public function test_units_that_all_share_sort_order_zero_keep_their_creation_order(): void
    {
        CourseUnit::query()->update(['sort_order' => 0]); // legacy data: every unit at 0
        $this->assertSame(['A', 'B', 'C', 'D'], $this->course->fresh()->units->pluck('title')->all());
    }

    public function test_course_detail_returns_units_in_the_new_order(): void
    {
        $this->actAsAdmin();
        [$a, $b, $c, $d] = $this->ids;
        $this->reorder([$b, $d, $c, $a])->assertOk();

        $units = $this->getJson('/api/v1/admin/courses/'.$this->course->id)->assertOk()->json('course.units');
        $this->assertSame([$b, $d, $c, $a], array_column($units, 'id'));
    }
}
