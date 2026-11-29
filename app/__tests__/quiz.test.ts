import { kindFromStatus, ApiError } from '@/api/client';
import { messageFor } from '@/lib/errors';
import {
  isValidJoinCode,
  normalizeJoinCode,
  percent,
  toSubmitAnswers,
  isValidParticipantName,
} from '@/lib/quiz';
import { strings } from '@/strings';

describe('kode gabung', () => {
  it('menerima kode dengan alfabet layanan dan menolak I atau O', () => {
    expect(isValidJoinCode('K7M2QX')).toBe(true);
    expect(isValidJoinCode('K7MIQX')).toBe(false);
    expect(isValidJoinCode('K7M2Q')).toBe(false);
  });

  it('merapikan spasi dan huruf kecil sebelum validasi', () => {
    expect(normalizeJoinCode(' k7m 2qx ')).toBe('K7M2QX');
  });
});

describe('nama peserta', () => {
  it('wajib 1 sampai 40 karakter', () => {
    expect(isValidParticipantName('   ')).toBe(false);
    expect(isValidParticipantName('Budi')).toBe(true);
    expect(isValidParticipantName('a'.repeat(41))).toBe(false);
  });
});

describe('jawaban', () => {
  it('mengubah peta jawaban menjadi daftar untuk dikirim', () => {
    expect(toSubmitAnswers({ q1: 2, q2: 0 })).toEqual([
      { question_id: 'q1', option_index: 2 },
      { question_id: 'q2', option_index: 0 },
    ]);
  });

  it('menghitung persentase dan aman dari pembagian nol', () => {
    expect(percent(4, 5)).toBe(80);
    expect(percent(0, 0)).toBe(0);
  });
});

describe('pemetaan error', () => {
  it('kode 401 menjadi unauthorized dan 5xx menjadi server', () => {
    expect(kindFromStatus(401)).toBe('unauthorized');
    expect(kindFromStatus(503)).toBe('server');
    expect(kindFromStatus(422)).toBe('client');
  });

  it('kode not_found dari layanan dipetakan ke pesan untuk pengguna', () => {
    const err = new ApiError(404, 'not_found', 'Kode tidak ditemukan', 'client');
    expect(messageFor(err)).toBe(strings.join.notFound);
  });

  it('kegagalan jaringan memakai pesan koneksi', () => {
    const err = new ApiError(0, 'network', 'Tidak ada koneksi', 'network');
    expect(messageFor(err)).toBe(strings.common.offline);
  });
});
