<?php

namespace App\Http\Controllers;

use App\Models\WaReminderLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class WaReminderController extends Controller
{
    private function normalizePhone(?string $raw): string
    {
        $digits = preg_replace('/\D+/', '', (string) $raw);
        if ($digits === '') {
            return '';
        }
        if (str_starts_with($digits, '0')) {
            $digits = '62' . substr($digits, 1);
        } elseif (str_starts_with($digits, '8')) {
            $digits = '62' . $digits;
        }
        return strlen($digits) >= 9 ? $digits : '';
    }

    public function sendMass(Request $request): JsonResponse
    {
        $items = $request->input('items', []);
        if (!is_array($items) || count($items) === 0) {
            return response()->json([
                'total' => 0,
                'processed' => 0,
                'items' => [],
                'message' => 'Tidak ada daftar warga belum lunas untuk diproses.',
            ]);
        }

        $gatewayUrl = config('services.fonnte.url', 'https://api.fonnte.com/send');
        $gatewayToken = config('services.fonnte.token');
        $delayMs = max(0, (int) config('services.fonnte.delay_ms', 800));
        $results = [];
        $processed = 0;

        foreach ($items as $index => $item) {
            $rawPhone = (string) ($item['nomor_wa_raw'] ?? $item['nomor_wa'] ?? '');
            $normalized = $this->normalizePhone($rawPhone);
            $nama = (string) ($item['nama'] ?? 'Warga');
            $blok = (string) ($item['blok'] ?? '-');
            $periode = (string) ($item['periode'] ?? '-');
            $nominal = (int) ($item['nominal'] ?? 35000);
            $pesan = (string) ($item['pesan'] ?? "Yth. Bapak/Ibu {$nama} ({$blok}), mohon segera melunasi iuran keamanan Nurmita Mas 2 dan 3 periode {$periode} sebesar Rp" . number_format($nominal, 0, ',', '.') . '. Terima kasih.');

            $status = 'perlu_konfigurasi_api';
            $gatewayResp = 'FONNTE_API_TOKEN belum diisi di .env.';

            if ($normalized === '') {
                $status = 'gagal';
                $gatewayResp = 'Nomor WhatsApp kosong atau tidak valid.';
            } elseif (!empty($gatewayUrl) && !empty($gatewayToken)) {
                try {
                    $resp = Http::withHeaders([
                            'Authorization' => (string) $gatewayToken,
                        ])
                        ->asForm()
                        ->timeout(10)
                        ->post($gatewayUrl, [
                            'target' => $normalized,
                            'message' => $pesan,
                            'countryCode' => '62',
                        ]);
                    $json = $resp->json();
                    $fonnteOk = $resp->successful() && (!is_array($json) || ($json['status'] ?? true) !== false);
                    $status = $fonnteOk ? 'terkirim' : 'gagal';
                    $gatewayResp = is_array($json) && isset($json['reason']) ? (string) $json['reason'] : $resp->body();
                } catch (\Throwable $e) {
                    $status = 'gagal';
                    $gatewayResp = $e->getMessage();
                }
                if ($index < count($items) - 1 && $delayMs > 0) {
                    usleep($delayMs * 1000);
                }
            }

            $log = WaReminderLog::create([
                'warga_id' => $item['warga_id'] ?? null,
                'nama' => $nama,
                'blok' => $blok,
                'nomor_wa_raw' => $rawPhone,
                'nomor_wa' => $normalized,
                'periode' => $periode,
                'nominal' => $nominal,
                'pesan' => $pesan,
                'status' => $status,
                'gateway_response' => $gatewayResp,
            ]);

            if ($status !== 'gagal') {
                $processed++;
            }

            $results[] = [
                'id' => $log->id,
                'warga_id' => $log->warga_id,
                'nama' => $log->nama,
                'blok' => $log->blok,
                'nomor_wa' => $log->nomor_wa,
                'status' => $log->status,
                'reason' => $log->gateway_response,
            ];
        }

        return response()->json([
            'total' => count($items),
            'processed' => $processed,
            'items' => $results,
        ]);
    }
}
