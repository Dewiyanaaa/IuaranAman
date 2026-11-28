<?php

use App\Http\Controllers\WaReminderController;
use Illuminate\Support\Facades\Route;

Route::post('/admin/wa-reminders/mass', [WaReminderController::class, 'sendMass']);
