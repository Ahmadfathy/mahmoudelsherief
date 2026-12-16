<?php

namespace Tests\Feature;

use App\Models\Course;
use App\Models\CourseUnit;
use App\Models\Lesson;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use RuntimeException;
use Tests\TestCase;

/** Mirrors CourseUnitReorderTest: lessons reorder has the same contract and protections as units. */
class LessonReorderTest extends TestCase
{
    use RefreshDatabase;

    private CourseUnit $unit;

    /** @var array<int, int> lesson ids in their original order */
    private array $ids;

    protected function setUp(): void
    {
        parent::setUp();
        $course = Course::create(['title' => 'Main', 'slug' => 'main', 'is_published' => true]);
        $this->unit = $course->units()->create(['title' => 'Unit', 'sort_order' => 0]);
        $this->ids = collect(['L1', 'L2', 'L3', 'L4'])
            ->map(fn (string $title, int $i) => $this->unit->lessons()->create([
                'title' => $title, 'slug' => strtolower($title), 'video_type' => 'url', 'sort_order' => $i,
            ])->id)
            ->all();
        Sanctum::actingAs(User::factory()->create(['role' => 'admin']), ['role:admin']);
    }

    private function reorder(array $lessonIds, ?CourseUnit $unit = null)
    {
        return $this->putJson('/api/v1/admin/units/'.($unit ?? $this->unit)->id.'/lessons/reorder', ['lesson_ids' => $lessonIds]);
    }

    /** @return array<int, string> */
    private function titles(): array
    {
        return $this->unit->lessons()->pluck('title')->all();
    }

    public function test_happy_path_reorders_and_returns_the_new_order(): void
    {
        [$a, $b, $c, $d] = $this->ids;

        $response = $this->reorder([$c, $a, $d, $b])->assertOk()->assertJsonPath('message', 'تم حفظ ترتيب الدروس.');

        $this->assertSame([$c, $a, $d, $b], array_column($response->json('lessons'), 'id'));
        $this->assertSame(['L3', 'L1', 'L4', 'L2'], $this->titles());
        $this->assertSame([0, 1, 2, 3], $this->unit->lessons()->pluck('sort_order')->all());
    }

    public function test_incomplete_list_is_rejected_and_nothing_changes(): void
    {
        [$a, $b, $c] = $this->ids; // L4 missing, e.g. added in another tab

        $this->reorder([$c, $b, $a])->assertUnprocessable()
            ->assertJsonPath('errors.lesson_ids.0', 'قائمة الدروس تغيّرت. حدّث الصفحة وحاول مرة أخرى.');

        $this->assertSame(['L1', 'L2', 'L3', 'L4'], $this->titles());
    }

    public function test_list_with_an_extra_id_is_rejected(): void
    {
        // An id that was deleted in another tab (no longer exists anywhere).
        $deleted = $this->unit->lessons()->create(['title' => 'gone', 'slug' => 'gone', 'video_type' => 'url'])->id;
        Lesson::whereKey($deleted)->delete();

        $this->reorder([...$this->ids, $deleted])->assertUnprocessable()
            ->assertJsonPath('errors.lesson_ids.0', 'بعض الدروس لا تنتمي إلى هذه الوحدة.');
        $this->assertSame(['L1', 'L2', 'L3', 'L4'], $this->titles());
    }

    public function test_lesson_from_a_different_unit_is_rejected_and_nothing_changes(): void
    {
        $otherUnit = $this->unit->course->units()->create(['title' => 'Other', 'sort_order' => 1]);
        $foreign = $otherUnit->lessons()->create(['title' => 'X', 'slug' => 'x', 'video_type' => 'url', 'sort_order' => 7])->id;
        [$a, $b, $c] = $this->ids;

        $this->reorder([$c, $b, $a, $foreign])->assertUnprocessable()
            ->assertJsonPath('errors.lesson_ids.0', 'بعض الدروس لا تنتمي إلى هذه الوحدة.');

        $this->assertSame(['L1', 'L2', 'L3', 'L4'], $this->titles());
        $this->assertSame(7, Lesson::find($foreign)->sort_order);
        $this->assertSame($otherUnit->id, Lesson::find($foreign)->course_unit_id);
    }

    public function test_missing_empty_or_duplicate_ids_are_422(): void
    {
        [$a, $b, $c] = $this->ids;

        $this->putJson('/api/v1/admin/units/'.$this->unit->id.'/lessons/reorder', [])
            ->assertUnprocessable()->assertJsonPath('errors.lesson_ids.0', 'ترتيب الدروس مطلوب.');
        $this->reorder([])->assertUnprocessable()->assertJsonPath('errors.lesson_ids.0', 'ترتيب الدروس مطلوب.');
        $this->reorder([$a, $a, $b, $c])->assertUnprocessable()->assertJsonValidationErrors('lesson_ids.1');
    }

    public function test_a_failure_mid_update_rolls_back_every_row(): void
    {
        [$a, $b, $c, $d] = $this->ids;
        $updates = 0;
        // Make the 3rd sort_order UPDATE fail, after two rows were already written inside the transaction.
        DB::listen(function ($query) use (&$updates): void {
            if (str_starts_with(strtolower($query->sql), 'update "lessons"') && ++$updates === 3) {
                throw new RuntimeException('simulated failure');
            }
        });

        $this->withoutExceptionHandling();
        try {
            $this->reorder([$d, $c, $b, $a]);
            $this->fail('Expected the simulated failure.');
        } catch (RuntimeException $e) {
            $this->assertSame('simulated failure', $e->getMessage());
        }

        $this->assertSame(['L1', 'L2', 'L3', 'L4'], $this->titles());
        $this->assertSame([0, 1, 2, 3], $this->unit->lessons()->pluck('sort_order')->all());
    }

    public function test_back_to_back_reorders_both_apply_cleanly(): void
    {
        [$a, $b, $c, $d] = $this->ids;

        $this->reorder([$d, $c, $b, $a])->assertOk();
        $this->reorder([$b, $d, $a, $c])->assertOk();

        $this->assertSame(['L2', 'L4', 'L1', 'L3'], $this->titles());
        $this->assertSame([0, 1, 2, 3], $this->unit->lessons()->pluck('sort_order')->all());
    }

    public function test_student_is_forbidden(): void
    {
        Sanctum::actingAs(User::factory()->create(['role' => 'student']), ['role:student']);

        $this->reorder(array_reverse($this->ids))->assertForbidden();
        $this->assertSame(['L1', 'L2', 'L3', 'L4'], $this->titles());
    }
}
