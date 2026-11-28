<?php

use Illuminate\Support\Facades\Route;

Route::get('/admin/pengingat', function () {
    return view('admin.pengingat');
})->name('admin.pengingat');
