import {
  GoogleGenAI,
  Type,
  type Content,
  type FunctionDeclaration,
} from '@google/genai';
import { getMarketSnapshot } from '../lib/marketData.ts';
import { forecastVolatility } from '../lib/forecasting.ts';
import {
  calculateCurrencyExposure,
  resolveEffectiveRate,
  runStressTests,
} from '../lib/financial.ts';
import { calculateResilienceScore } from '../lib/resilience.ts';
import { formatIDR, formatPercent, formatRate } from '../lib/formatters.ts';
import type {
  AgentRunResult,
  AgentStep,
  CurrencyCode,
  ForecastHorizon,
} from '../lib/types.ts';
import { dbStore } from './store.ts';

const AGENT_FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'get_exchange_rate',
    description:
      'Mengambil nilai tukar terkini (data simulasi terkalibrasi), perubahan harian, volatilitas historis, dan klasifikasi risiko pasar untuk pasangan mata uang.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        currency: {
          type: Type.STRING,
          description: 'Kode mata uang asing terhadap IDR: USD, EUR, atau SGD.',
        },
      },
      required: ['currency'],
    },
  },
  {
    name: 'get_historical_data',
    description:
      'Mengambil rangkaian data historis nilai tukar dan indikator makroekonomi selama jumlah hari tertentu.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        currency: {
          type: Type.STRING,
          description: 'Kode mata uang asing: USD, EUR, atau SGD.',
        },
        days: {
          type: Type.NUMBER,
          description: 'Jumlah hari historis yang diambil (30 hingga 90).',
        },
      },
      required: ['currency'],
    },
  },
  {
    name: 'forecast_volatility',
    description:
      'Menjalankan mesin peramalan volatilitas GARCH(1,1) prototipe untuk horizon 7 hari atau 30 hari beserta interval kepercayaan statistik.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        currency: {
          type: Type.STRING,
          description: 'Kode mata uang asing: USD, EUR, atau SGD.',
        },
        horizonDays: {
          type: Type.NUMBER,
          description: 'Horizon peramalan: 7 atau 30 hari.',
        },
      },
      required: ['currency', 'horizonDays'],
    },
  },
  {
    name: 'calculate_currency_exposure',
    description:
      'Membaca profil finansial bisnis pengguna yang tersimpan dan menghitung eksposur valas bersih, biaya valas dalam IDR, laba operasional, rasio eksposur, serta sensitivitas depresiasi.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        useMarketRate: {
          type: Type.BOOLEAN,
          description: 'Gunakan kurs pasar simulasi terkini jika true.',
        },
      },
    },
  },
  {
    name: 'run_stress_test',
    description:
      'Menjalankan skenario stress testing keuangan untuk penguatan Rupiah 5%, pelemahan 5%, pelemahan 10%, serta opsional skenario persentase depresiasi kustom.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        customDepreciationPct: {
          type: Type.NUMBER,
          description:
            'Persentase perubahan kurs kustom (positif = Rupiah melemah, negatif = Rupiah menguat). Opsional.',
        },
        customLabel: {
          type: Type.STRING,
          description: 'Label deskriptif untuk skenario kustom.',
        },
      },
    },
  },
  {
    name: 'calculate_resilience_score',
    description:
      'Menghitung Skor Ketahanan Ekonomi Digital (0-100) berdasarkan formula deterministik 5 indikator beserta kerentanan dan rekomendasi perbaikan.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        horizonDays: {
          type: Type.NUMBER,
          description: 'Horizon volatilitas acuan (7 atau 30 hari).',
        },
      },
    },
  },
  {
    name: 'generate_risk_report',
    description:
      'Mengajukan pembuatan Laporan Risiko Terstruktur ke Pusat Persetujuan (Human-in-the-Loop). Laporan TIDAK langsung dibuat sebelum pengguna menyetujui.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Judul laporan risiko dalam Bahasa Indonesia.',
        },
        reason: {
          type: Type.STRING,
          description: 'Alasan pentingnya laporan ini dibuat berdasarkan temuan analisis.',
        },
        agentCommentary: {
          type: Type.STRING,
          description: 'Ringkasan interpretasi dan rekomendasi strategis untuk dilampirkan di laporan.',
        },
      },
      required: ['title', 'reason'],
    },
  },
  {
    name: 'create_notification',
    description:
      'Mengajukan pengiriman notifikasi peringatan risiko bisnis ke Pusat Persetujuan (Human-in-the-Loop). Notifikasi TIDAK langsung dikirim sebelum pengguna menyetujui.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: 'Judul singkat notifikasi peringatan.',
        },
        message: {
          type: Type.STRING,
          description: 'Isi pesan peringatan risiko beserta dampak kuantitatifnya.',
        },
        severity: {
          type: Type.STRING,
          description: 'Tingkat keparahan: info, warning, atau critical.',
        },
        reason: {
          type: Type.STRING,
          description: 'Alasan pengiriman notifikasi ini kepada pengambil keputusan.',
        },
      },
      required: ['title', 'message', 'severity', 'reason'],
    },
  },
];

const TASK_LABELS: Record<string, string> = {
  get_exchange_rate: 'Mengambil Nilai Tukar Terkini',
  get_historical_data: 'Mengambil Data Historis & Indikator Makro',
  forecast_volatility: 'Menjalankan Proyeksi Volatilitas GARCH(1,1)',
  calculate_currency_exposure: 'Menghitung Eksposur Valuta Asing Bisnis',
  run_stress_test: 'Menjalankan Simulasi Stress Test Kurs',
  calculate_resilience_score: 'Menghitung Skor Ketahanan Ekonomi Digital',
  generate_risk_report: 'Mengajukan Pembuatan Laporan Risiko (Menunggu Persetujuan)',
  create_notification: 'Mengajukan Pengiriman Notifikasi Risiko (Menunggu Persetujuan)',
};

function sanitizeCurrency(input: unknown, fallback: CurrencyCode): CurrencyCode {
  if (input === 'USD' || input === 'EUR' || input === 'SGD') return input;
  return fallback;
}

export async function runResiliSenseAgent(
  userPrompt: string
): Promise<AgentRunResult> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY belum tersedia di konfigurasi server. Silakan atur kunci API di panel Settings > Secrets.'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      timeout: 20000,
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const profile = dbStore.getProfile();
  const settings = dbStore.getSettings();
  const defaultCurrency = profile.primaryCurrency || settings.activeCurrency || 'USD';

  const steps: AgentStep[] = [];
  const queuedApprovalIds: string[] = [];

  const systemInstruction = `Anda adalah Agen Intelijen ResiliSense untuk platform analisis risiko nilai tukar bagi pelaku ekonomi digital di Indonesia.

Aturan wajib:
1. Selalu gunakan Bahasa Indonesia yang profesional, jernih, dan terstruktur.
2. JANGAN PERNAH mengarang angka kurs, volatilitas, laba, atau skor ketahanan. Selalu panggil alat (tools) yang tersedia untuk memperoleh data dan perhitungan deterministik.
3. Pecah permintaan pengguna ke dalam urutan alat yang logis (Anda dapat memanggil beberapa alat secara paralel jika independen):
   - Panggil get_exchange_rate dan get_historical_data untuk memahami kondisi pasar.
   - Panggil forecast_volatility untuk memproyeksikan volatilitas (7 atau 30 hari).
   - Panggil calculate_currency_exposure untuk membaca profil bisnis aktif dan menghitung dampak arus kas.
   - Panggil run_stress_test untuk melihat simulasi penguatan/pelemahan Rupiah (termasuk 5% dan 10% atau persentase yang diminta pengguna).
   - Panggil calculate_resilience_score untuk memperoleh skor ketahanan (0-100).
   - Setelah analisis selesai, panggil generate_risk_report dan create_notification agar tindakan tersebut diajukan ke Pusat Persetujuan (Human-in-the-Loop).
4. Jelaskan secara eksplisit dalam jawaban akhir bahwa:
   - Data pasar & peramalan menggunakan data simulasi prototipe.
   - Model volatilitas memprediksi tingkat ketidakpastian/fluktuasi, BUKAN arah kurs pasti di masa depan.
   - Laporan risiko dan notifikasi baru berstatus "Menunggu Persetujuan Manusia" di Pusat Persetujuan dan belum dieksekusi sebelum disetujui pengguna.
5. Profil bisnis aktif saat ini: ${profile.businessName} (${profile.businessType}), mata uang utama ${profile.primaryCurrency}.`;

  const contents: Content[] = [
    {
      role: 'user',
      parts: [{ text: userPrompt }],
    },
  ];

  // Track latest analytical outputs to build structured summary
  let latestMarket = getMarketSnapshot(defaultCurrency, 90);
  let latestForecast = forecastVolatility(defaultCurrency, settings.forecastHorizon);
  let latestExposure = calculateCurrencyExposure(
    profile,
    resolveEffectiveRate(profile, latestMarket.currentRate)
  );
  let latestStress = runStressTests(
    profile,
    resolveEffectiveRate(profile, latestMarket.currentRate)
  );
  let latestResilience = calculateResilienceScore(
    profile,
    latestExposure,
    latestForecast.forecastVolatility30d
  );

  let finalAnswer = '';
  const maxTurns = 10;

  for (let turn = 0; turn < maxTurns; turn++) {
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents,
      config: {
        systemInstruction,
        tools: [{ functionDeclarations: AGENT_FUNCTION_DECLARATIONS }],
      },
    });

    const modelContent = response.candidates?.[0]?.content;
    const functionCalls = response.functionCalls;

    if (!functionCalls || functionCalls.length === 0) {
      finalAnswer =
        response.text?.trim() ||
        'Analisis selesai dijalankan berdasarkan seluruh parameter profil bisnis dan model volatilitas terkini.';
      break;
    }

    if (modelContent) {
      contents.push(modelContent);
    }

    const functionResponseParts = [];

    for (const fc of functionCalls) {
      const startMs = Date.now();
      const args = (fc.args ?? {}) as Record<string, unknown>;
      const toolName = fc.name ?? 'unknown_tool';

      let toolOutput: Record<string, unknown> = {};
      let resultSummary = '';
      let stepStatus: AgentStep['status'] = 'completed';

      try {
        if (toolName === 'get_exchange_rate') {
          const cur = sanitizeCurrency(args.currency, defaultCurrency);
          latestMarket = getMarketSnapshot(cur, 90);
          toolOutput = {
            pair: latestMarket.pair,
            currentRate: latestMarket.currentRate,
            previousClose: latestMarket.previousClose,
            dailyChangePct: latestMarket.dailyChangePct,
            annualizedVolatility: latestMarket.annualizedVolatility,
            riskLevel: latestMarket.riskLevel,
            isSimulated: latestMarket.isSimulated,
            dataSourceLabel: latestMarket.dataSourceLabel,
          };
          resultSummary = `${latestMarket.pair}: Rp ${formatRate(latestMarket.currentRate)} (${formatPercent(latestMarket.dailyChangePct, 2, true)} harian, Risiko ${latestMarket.riskLevel}, Data Simulasi).`;
        } else if (toolName === 'get_historical_data') {
          const cur = sanitizeCurrency(args.currency, defaultCurrency);
          const days =
            typeof args.days === 'number'
              ? Math.max(30, Math.min(90, Math.round(args.days)))
              : 90;
          latestMarket = getMarketSnapshot(cur, days);
          const rates = latestMarket.history.map((h) => h.rate);
          const minRate = Math.min(...rates);
          const maxRate = Math.max(...rates);
          toolOutput = {
            pair: latestMarket.pair,
            daysCount: latestMarket.history.length,
            minRate,
            maxRate,
            latestRate: latestMarket.currentRate,
            historicalVolatility30d: latestMarket.historicalVolatility30d,
            annualizedVolatility: latestMarket.annualizedVolatility,
            indicators: latestMarket.indicators,
            isSimulated: true,
          };
          resultSummary = `Diambil ${latestMarket.history.length} hari historis ${latestMarket.pair} (Rentang Rp ${formatRate(minRate)}–Rp ${formatRate(maxRate)}, Vol. 30H ${formatPercent(latestMarket.historicalVolatility30d, 2)}).`;
        } else if (toolName === 'forecast_volatility') {
          const cur = sanitizeCurrency(args.currency, defaultCurrency);
          const horizon: ForecastHorizon = args.horizonDays === 7 ? 7 : 30;
          latestForecast = forecastVolatility(cur, horizon);
          const lastPoint = latestForecast.series[latestForecast.series.length - 1];
          toolOutput = {
            pair: latestForecast.pair,
            modelName: latestForecast.modelName,
            horizonDays: latestForecast.horizonDays,
            historicalVolatilityAnnualized:
              latestForecast.historicalVolatilityAnnualized,
            forecastVolatility7d: latestForecast.forecastVolatility7d,
            forecastVolatility30d: latestForecast.forecastVolatility30d,
            riskLevel: latestForecast.riskLevel,
            ci95RangeAtHorizonEnd: lastPoint
              ? { low: lastPoint.ci95Low, high: lastPoint.ci95High }
              : null,
            directionalDisclaimer: latestForecast.directionalDisclaimer,
            isSimulated: true,
          };
          resultSummary = `Volatilitas 7H: ${formatPercent(latestForecast.forecastVolatility7d, 2)}, 30H: ${formatPercent(latestForecast.forecastVolatility30d, 2)} (Risiko ${latestForecast.riskLevel}).`;
        } else if (toolName === 'calculate_currency_exposure') {
          const effectiveRate = resolveEffectiveRate(
            profile,
            latestMarket.currentRate
          );
          latestExposure = calculateCurrencyExposure(profile, effectiveRate);
          toolOutput = {
            businessName: profile.businessName,
            businessType: profile.businessType,
            exposure: latestExposure,
          };
          resultSummary = `Eksposur valas bersih ${formatIDR(latestExposure.netForeignExposureIdr, true)} (${formatPercent(latestExposure.exposureRatioPct, 1)} pendapatan); Laba operasi ${formatIDR(latestExposure.operatingProfitIdr, true)}.`;
        } else if (toolName === 'run_stress_test') {
          const effectiveRate = resolveEffectiveRate(
            profile,
            latestMarket.currentRate
          );
          const customDep =
            typeof args.customDepreciationPct === 'number'
              ? args.customDepreciationPct
              : undefined;
          latestStress = runStressTests(
            profile,
            effectiveRate,
            customDep !== undefined
              ? {
                  rateChangePct: customDep,
                  label:
                    typeof args.customLabel === 'string' && args.customLabel
                      ? args.customLabel
                      : `Skenario Kustom ${customDep > 0 ? '+' : ''}${customDep}%`,
                }
              : undefined
          );
          toolOutput = {
            baseRate: effectiveRate,
            scenarios: latestStress,
          };
          const dep5 = latestStress.find((s) => s.id === 'idr-depreciates-5');
          const dep10 = latestStress.find((s) => s.id === 'idr-depreciates-10');
          resultSummary = `Stress test selesai: Pelemahan 5% berdampak ${formatIDR(dep5?.profitDeltaIdr ?? 0, true)}; Pelemahan 10% berdampak ${formatIDR(dep10?.profitDeltaIdr ?? 0, true)}.`;
        } else if (toolName === 'calculate_resilience_score') {
          const horizon: ForecastHorizon = args.horizonDays === 7 ? 7 : 30;
          const volRef =
            horizon === 7
              ? latestForecast.forecastVolatility7d
              : latestForecast.forecastVolatility30d;
          latestResilience = calculateResilienceScore(
            profile,
            latestExposure,
            volRef
          );
          toolOutput = {
            overallScore: latestResilience.overallScore,
            riskCategory: latestResilience.riskCategory,
            indicators: latestResilience.indicators,
            vulnerabilities: latestResilience.vulnerabilities,
            improvements: latestResilience.improvements,
            prototypeDisclaimer: latestResilience.prototypeDisclaimer,
          };
          resultSummary = `Skor Ketahanan: ${latestResilience.overallScore}/100 (Kategori Risiko: ${latestResilience.riskCategory}).`;
        } else if (toolName === 'generate_risk_report') {
          const title =
            typeof args.title === 'string' && args.title.trim()
              ? args.title.trim()
              : `Laporan Analisis Risiko Kurs — ${profile.businessName}`;
          const reason =
            typeof args.reason === 'string' && args.reason.trim()
              ? args.reason.trim()
              : 'Mendokumentasikan dampak fluktuasi nilai tukar dan strategi mitigasi untuk tinjauan manajemen.';
          const commentary =
            typeof args.agentCommentary === 'string' ? args.agentCommentary : undefined;

          const approval = dbStore.createApproval({
            actionType: 'generate_risk_report',
            title,
            proposedAction: `Menerbitkan laporan risiko terstruktur lengkap (${latestResilience.overallScore}/100) ke arsip Laporan Risiko.`,
            reason,
            expectedResult:
              'Laporan risiko lengkap tersimpan di modul Laporan Risiko dan siap diekspor (Markdown/PDF).',
            requestedBy: 'Agen AI',
            payload: {
              title,
              businessProfile: profile,
              marketSnapshot: latestMarket,
              volatilityForecast: latestForecast,
              exposureAnalysis: latestExposure,
              stressTests: latestStress,
              resilienceScore: latestResilience,
              agentCommentary: commentary,
            },
          });
          queuedApprovalIds.push(approval.id);
          stepStatus = 'awaiting_approval';
          toolOutput = {
            approvalId: approval.id,
            status: 'pending_human_approval',
            message:
              'Permintaan pembuatan laporan telah diajukan ke Pusat Persetujuan. Menunggu persetujuan manusia sebelum dieksekusi.',
          };
          resultSummary = `Menunggu persetujuan manusia di Pusat Persetujuan (ID: ${approval.id}). Laporan belum diterbitkan.`;
        } else if (toolName === 'create_notification') {
          const title =
            typeof args.title === 'string' && args.title.trim()
              ? args.title.trim()
              : 'Peringatan Risiko Nilai Tukar';
          const message =
            typeof args.message === 'string' && args.message.trim()
              ? args.message.trim()
              : `Volatilitas ${latestMarket.pair} berada di level ${latestForecast.riskLevel} dengan dampak depresiasi 10% sebesar ${formatIDR(latestExposure.impactPer10PctDepIdr)}.`;
          const severity =
            args.severity === 'critical' || args.severity === 'warning'
              ? args.severity
              : 'warning';
          const reason =
            typeof args.reason === 'string' && args.reason.trim()
              ? args.reason.trim()
              : 'Memberikan peringatan dini kepada pemangku kepentingan terkait potensi tekanan margin.';

          const approval = dbStore.createApproval({
            actionType: 'create_notification',
            title: `Kirim Notifikasi: ${title}`,
            proposedAction: `Mengirim peringatan risiko (${severity.toUpperCase()}) melalui ${settings.preferredNotificationChannel}.`,
            reason,
            expectedResult:
              'Notifikasi peringatan muncul di pusat notifikasi eksekutif dan tercatat di log aktivitas.',
            requestedBy: 'Agen AI',
            payload: {
              title,
              message,
              severity,
              channel: settings.preferredNotificationChannel,
            },
          });
          queuedApprovalIds.push(approval.id);
          stepStatus = 'awaiting_approval';
          toolOutput = {
            approvalId: approval.id,
            status: 'pending_human_approval',
            message:
              'Pengiriman notifikasi telah dimasukkan ke antrean Pusat Persetujuan.',
          };
          resultSummary = `Menunggu persetujuan manusia di Pusat Persetujuan (ID: ${approval.id}). Notifikasi belum dikirim.`;
        } else {
          stepStatus = 'failed';
          toolOutput = { error: `Alat ${toolName} tidak dikenali.` };
          resultSummary = `Alat ${toolName} tidak ditemukan.`;
        }
      } catch (err) {
        stepStatus = 'failed';
        const msg = err instanceof Error ? err.message : 'Kesalahan eksekusi alat';
        toolOutput = { error: msg };
        resultSummary = `Gagal: ${msg}`;
      }

      const durationMs = Math.max(2, Date.now() - startMs);
      steps.push({
        id: `step-${steps.length + 1}`,
        taskName: TASK_LABELS[toolName] ?? toolName,
        toolName,
        argumentsSummary:
          Object.keys(args).length > 0 ? JSON.stringify(args) : '{}',
        status: stepStatus,
        resultSummary,
        timestamp: new Date().toISOString(),
        durationMs,
      });

      functionResponseParts.push({
        functionResponse: {
          id: fc.id,
          name: toolName,
          response: toolOutput,
        },
      });
    }

    contents.push({
      role: 'user',
      parts: functionResponseParts,
    });
  }

  dbStore.logActivity({
    actor: 'Agen AI',
    action: 'Eksekusi Alur Analisis Agen',
    detail: `Permintaan: "${userPrompt.slice(0, 90)}${userPrompt.length > 90 ? '...' : ''}" — ${steps.length} langkah dijalankan, ${queuedApprovalIds.length} antrean persetujuan.`,
    status: 'Selesai',
  });

  return {
    runId: `run-${Date.now()}`,
    prompt: userPrompt,
    createdAt: new Date().toISOString(),
    steps,
    finalAnswerMarkdown: finalAnswer,
    structuredSummary: {
      currentRate: latestMarket.currentRate,
      forecastVol7d: latestForecast.forecastVolatility7d,
      forecastVol30d: latestForecast.forecastVolatility30d,
      riskLevel: latestForecast.riskLevel,
      resilienceScore: latestResilience.overallScore,
      exposureRatioPct: latestExposure.exposureRatioPct,
      stressComparison: latestStress,
    },
    queuedApprovalsCount: queuedApprovalIds.length,
    queuedApprovalIds,
  };
}
