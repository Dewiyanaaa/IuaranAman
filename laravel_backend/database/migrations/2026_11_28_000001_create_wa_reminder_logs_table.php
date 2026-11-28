<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('wa_reminder_logs', function (Blueprint $table) {
            $table->id();
            $table->string('warga_id')->nullable();
            $table->string('nama');
            $table->string('blok');
            $table->string('nomor_wa_raw')->nullable();
            $table->string('nomor_wa')->nullable();
            $table->string('periode');
            $table->unsignedBigInteger('nominal')->default(35000);
            $table->text('pesan');
            $table->string('status')->default('simulasi'); // terkirim | simulasi | gagal
            $table->text('gateway_response')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('wa_reminder_logs');
    }
};
