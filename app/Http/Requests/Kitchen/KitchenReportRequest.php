<?php

namespace App\Http\Requests\Kitchen;

use App\Services\Shifts\ShiftClock;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\ValidationException;

class KitchenReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        /*
         * Workspace authorization is enforced
         * by the route middleware.
         */

        return true;
    }

    public function rules(): array
    {
        return [

            'date_from' => [
                'required',
                'date_format:Y-m-d',
            ],

            'date_to' => [
                'required',
                'date_format:Y-m-d',
                'after_or_equal:date_from',
            ],

            'shift_id' => [
                'nullable',
                'integer',
                'min:1',
            ],

            'menu_item_id' => [
                'nullable',
                'integer',
                'min:1',
            ],

            'recorded_by_employee_id' => [
                'nullable',
                'integer',
                'min:1',
            ],

            'q' => [
                'nullable',
                'string',
                'max:150',
            ],
        ];
    }

    /*
    |--------------------------------------------------------------------------
    | Validated Report Filters
    |--------------------------------------------------------------------------
    */

    public function filters(): array
    {
        $validated = $this->validated();

        $timezone = new DateTimeZone(
            ShiftClock::TIMEZONE
        );

        $from = new DateTimeImmutable(
            $validated['date_from'],
            $timezone
        );

        $to = new DateTimeImmutable(
            $validated['date_to'],
            $timezone
        );

        $days = (int) $from
            ->diff($to)
            ->format('%a');

        if ($days > 365) {

            throw ValidationException::withMessages([
                'date_to' => 'Periode laporan maksimal 366 hari.',
            ]);
        }

        return $validated;
    }
}
