<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WaReminderLog extends Model
{
    protected $table = 'wa_reminder_logs';

    protected $fillable = [
        'warga_id',
        'nama',
        'blok',
        'nomor_wa_raw',
        'nomor_wa',
        'periode',
        'nominal',
        'pesan',
        'status',
        'gateway_response',
    ];
}
