import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { DeviceDiscovery } from '@/cloud/homeassistant'
import { delocalizeValue, localizeDiscovery, localizeValue } from '@/util/ha_locale'

describe('korean appliance value localization', () => {
    test('translates the washer course, water temperature and dry level tokens', () => {
        // These are the values F21VDT_AKOR publishes on course/downloaded_course/
        // operation_course, water_temp and dry_level. They previously reached Home
        // Assistant untranslated because the table had no entry for them.
        const expected: Record<string, string> = {
            NONE: '없음',
            SMALL_LOAD: '소량 세탁',
            SPEEDWASH: '스피드 워시',
            TUB_CLEAN: '통살균',
            SOAKING: '불림',
            NO_ERROR: '오류 없음',
            WIND: '바람 건조',
            TURBO: '터보',
            '30_C': '30°C',
            '95_C': '95°C',
            '30_MIN': '30분 건조',
            '150_MIN': '150분 건조',
        }

        for (const [value, korean] of Object.entries(expected))
            assert.equal(localizeValue(value, 'korean'), korean, value)
    })

    test('leaves the same values untouched in english', () => {
        assert.equal(localizeValue('SMALL_LOAD', 'english'), 'SMALL_LOAD')
        assert.equal(localizeValue('30_MIN', undefined), '30_MIN')
    })

    test('translates confirmed dishwasher labels and course values', () => {
        const expected: Record<string, string> = {
            SOAK: '불림',
            NORMAL: '표준',
            STEAM_TUB_CLEAN: '스팀통살균',
            STEAM_REFRESH: '스팀리프레시',
            disabled: '꺼짐',
            UPPER: '위',
            LOWER: '아래',
        }
        for (const [value, korean] of Object.entries(expected))
            assert.equal(localizeValue(value, 'korean'), korean, value)

        const config = {
            device: { name: 'LG Dishwasher' },
            components: {
                stored: { platform: 'sensor', name: 'Stored download course' },
                chime: { platform: 'binary_sensor', name: 'Product chime' },
                reminder: { platform: 'binary_sensor', name: 'Tub sterilization reminder' },
                display: { platform: 'binary_sensor', name: 'Front time display' },
                rinse: { platform: 'sensor', name: 'Rinse aid level' },
                hardness: { platform: 'sensor', name: 'Water hardness level' },
                dual: { platform: 'binary_sensor', name: 'Dual zone' },
                half: { platform: 'sensor', name: 'Half load zone' },
                extra: { platform: 'binary_sensor', name: 'Safe rinse' },
                washer_extra: { platform: 'binary_sensor', name: 'Extra rinse' },
                steam: { platform: 'binary_sensor', name: 'Steam' },
                sanitize: { platform: 'binary_sensor', name: 'High temperature sanitize' },
                dry: { platform: 'binary_sensor', name: 'High temperature dry' },
                lock: { platform: 'binary_sensor', name: 'Control lock' },
                delay: { platform: 'binary_sensor', name: 'Delay active' },
            },
        } as unknown as DeviceDiscovery
        const localized = localizeDiscovery(config, 'korean').components as Record<string, Record<string, unknown>>
        assert.deepEqual(
            Object.values(localized).map((component) => component.name),
            [
                '저장된 다운로드 코스',
                '제품 알림음',
                '통살균 알림등',
                '전면 시간 표시',
                '린스 투입량',
                '물 경도 레벨',
                '듀얼존',
                '부분세척',
                '안심헹굼',
                '추가 헹굼',
                '스팀',
                '고온살균',
                '고온건조',
                '버튼잠금',
                '예약 활성',
            ],
        )
    })

    test('translates confirmed dryer panel labels and tub sterilization', () => {
        const expected: Record<string, string> = {
            SELFCLEANING: '통살균',
            DAMP: '섬세',
            LESS: '약',
            IRON: '표준',
            CUPBOARD: '표준+',
            VERY_DRY: '강력',
            ENERGY: '에너지',
            SPEED: '스피드',
            TIMEDRY: '시간건조',
            CONDENSERCARE: '콘덴서 케어',
            COOLAIR: '송풍',
            WARMAIR: '온풍',
            TURBO: '터보',
        }
        for (const [value, korean] of Object.entries(expected))
            assert.equal(localizeValue(value, 'korean'), korean, value)

        const config = {
            device: { name: 'LG Dryer' },
            components: {
                eco_hybrid: { platform: 'sensor', name: 'eco_hybrid' },
                other_model_eco_hybrid: { platform: 'sensor', name: 'EcoHybrid' },
                anti_crease: { platform: 'binary_sensor', name: 'Anti crease' },
                smart_care: { platform: 'binary_sensor', name: 'Smart Care' },
                reservation: { platform: 'binary_sensor', name: 'Reservation active' },
                cycle_energy: { platform: 'sensor', name: 'Cycle energy' },
            },
        } as unknown as DeviceDiscovery
        const localized = localizeDiscovery(config, 'korean').components as Record<string, Record<string, unknown>>
        assert.deepEqual(
            Object.values(localized).map((component) => component.name),
            ['절약건조', '에코 하이브리드', '구김 방지', '스마트케어', '예약 활성', '회차 전력 사용량'],
        )
    })

    test('leaves a climate entity its Home Assistant HVAC modes', () => {
        // Home Assistant accepts only its own HVAC modes here and drops the rest, so a
        // translated "off" left the air conditioners with no way to be turned off.
        const config = {
            device: { name: 'x' },
            components: {
                climate: {
                    platform: 'climate',
                    modes: ['off', 'cool', 'dry', 'fan_only', 'heat', 'auto'],
                    swing_modes: ['off', 'swing', 'position_1'],
                    fan_modes: ['level_1', 'natural'],
                },
            },
        } as unknown as DeviceDiscovery
        const localized = localizeDiscovery(config, 'korean').components.climate as Record<string, unknown>

        assert.deepEqual(localized.modes, ['off', 'cool', 'dry', 'fan_only', 'heat', 'auto'])
        // The other lists are free text the appliance and Rethink agree on, so they do
        // get translated — including the same "off" token.
        assert.deepEqual(localized.swing_modes, ['꺼짐', '회전', '위치1'])
        assert.deepEqual(localized.fan_modes, ['1단', '자연풍'])
    })

    test('still translates the modes of entities that name their own', () => {
        // A humidifier's modes are names we chose, not a Home Assistant enumeration.
        const config = {
            device: { name: 'x' },
            components: {
                dehumidifier: { platform: 'humidifier', modes: ['smart', 'fast', 'silent'] },
            },
        } as unknown as DeviceDiscovery
        const localized = localizeDiscovery(config, 'korean').components.dehumidifier as Record<string, unknown>
        assert.deepEqual(localized.modes, ['스마트', '쾌속', '저소음'])
    })

    test('translates the WINF AI dry entity and its options', () => {
        const config = {
            device: { name: 'LG Air Conditioner' },
            components: {
                ai_dry_strength: {
                    platform: 'select',
                    name: 'AI dry strength',
                    options: ['weak_wind', 'medium_wind', 'strong_wind'],
                },
            },
        } as unknown as DeviceDiscovery

        const localized = localizeDiscovery(config, 'korean').components.ai_dry_strength as Record<string, unknown>
        assert.equal(localized.name, 'AI건조 바람 세기')
        assert.deepEqual(localized.options, ['약풍', '중풍', '강풍'])
    })

    test('names the bedroom air conditioner auto comfort level sensor', () => {
        const config = {
            device: { name: 'LG Air Conditioner' },
            components: { auto_comfort: { platform: 'sensor', name: 'Auto comfort level' } },
        } as unknown as DeviceDiscovery

        assert.equal(localizeDiscovery(config, 'korean').components.auto_comfort.name, '자동 모드 쾌적 단계')
    })

    test('keeps the air purifier sleep timer distinct from the washer dry level', () => {
        // Both would render as "30분" if the dry level were not disambiguated, which
        // would make the reverse map send a dry-level token to the sleep timer select.
        assert.equal(localizeValue('30_minutes', 'korean'), '30분')
        assert.equal(delocalizeValue('30분', 'korean'), '30_minutes')
        assert.equal(delocalizeValue('30분 건조', 'korean'), '30_MIN')
    })
})

describe('washer energy sensor names', () => {
    test('names the estimate and keeps the shared cumulative name', () => {
        const config = {
            device: { name: 'LG Washer' },
            components: {
                estimated_energy: { platform: 'sensor', name: 'Estimated energy' },
                energy_total: { platform: 'sensor', name: '누적 전력 사용량' },
            },
        } as unknown as DeviceDiscovery
        const localized = localizeDiscovery(config, 'korean').components as Record<string, Record<string, unknown>>
        assert.equal(localized.estimated_energy.name, '예상 전력 사용량')
        assert.equal(localized.energy_total.name, '누적 전력 사용량')
    })
})

describe('dryer cycle count name', () => {
    test('names the cumulative count and keeps the existing cycle count name', () => {
        const config = {
            device: { name: 'LG Dryer' },
            components: {
                total_cycles: { platform: 'sensor', name: 'Total cycles' },
                cycle_count: { platform: 'sensor', name: 'Cycle count' },
            },
        } as unknown as DeviceDiscovery
        const localized = localizeDiscovery(config, 'korean').components as Record<string, Record<string, unknown>>
        assert.equal(localized.total_cycles.name, '누적 사용 횟수')
        assert.equal(localized.cycle_count.name, '운전 횟수')
    })
})

describe('Wi-Fi signal sensor name', () => {
    test('is translated in korean and left as is in english', () => {
        const config = {
            device: { identifiers: 'id', name: 'LG Washer' },
            origin: { name: 'rethink' },
            components: {
                wifirssi: { platform: 'sensor', unique_id: 'id-wifirssi', name: 'Wi-Fi signal' },
            },
        } as unknown as DeviceDiscovery

        assert.equal(localizeDiscovery(config, 'korean').components.wifirssi.name, 'Wi-Fi 신호 세기')
        assert.equal(localizeDiscovery(config, 'english').components.wifirssi.name, 'Wi-Fi signal')
    })
})

describe('LG Styler labels', () => {
    test('translates every value the styler publishes', () => {
        const expected: Record<string, string> = {
            POWEROFF: '전원 꺼짐',
            STYLER_STANDBY: '대기 중',
            STYLING: '스타일링 중',
            PAUSE: '일시정지',
            STYLER_COMPLETE: '코스 완료',
            STYLER_CHECK: '제품 확인 필요',
            STYLER_DIAGNOSIS: '스마트 진단 중',
            STORING: '보관 중',
            STYLER_RESERVED: '예약 중',
            POWER_SAVING: '절전 모드 실행 중',
            PRESTEAM: '스팀 준비 중',
            STYLER_REFRESHING: '리프레쉬 중',
            DRYING: '건조 중',
            STERILIZING: '살균 중',
            NONE: '없음',
            STYLING_STANDARD: '스타일링 표준',
            STYLING_QUICK: '급속',
            STYLING_INTENSIVE: '강력',
            STYLER_WOOL_KNIT: '울/니트',
            SUIT_COAT: '정장/코트',
            FUNCTIONAL: '기능성',
            SANITIZE_STANDARD: '위생살균 표준',
            SANITIZE_BEDDING: '침구',
            AUTO_DRY: '자동건조',
            SNOW_RAIN: '눈/비',
            DEHUMIDIFY_120: '실내제습 120분',
            DEHUMIDIFY_240: '실내제습 240분',
            PADDING_CARE: '패딩 관리',
            FINE_DUST: '미세먼지',
            VIRUS: '바이러스',
            JEANS_CARE: '청바지 관리',
            FUR_LEATHER_CARE: '모피/가죽 관리',
            STATIC_REMOVAL: '정전기 제거',
            SMART_SUIT_UNIFORM_STERILIZE: '정장/교복 살균',
            SMART_SCARF_CARE: '목도리 관리',
            SMART_PANTS_CARE: '바지 관리',
            SMART_QUIET_CARE: '조용조용 관리',
            SMART_COAT_WARM: '외투 데우기',
            SMART_STATIC_REMOVAL: '정전기 제거',
            SMART_OLD_CLOTHES_CARE: '오래된 옷 관리',
            SMART_BLANKET_WARM: '담요 데우기',
            SMART_DRESS_SHIRT_DRY: '드레스셔츠 건조',
            SMART_FUR_LEATHER_CARE: '모피/가죽 관리',
            SMART_JEANS_CARE: '청바지 관리',
            SMART_BABY_CLOTHES_STERILIZE: '아기옷 살균',
            SMART_DOLL_STERILIZE: '인형 살균',
            SMART_WOOL_KNIT_DRY: '울/니트 건조',
            SMART_RAINY_SEASON_DRY: '장마철 빨래 건조',
            SMART_UNIFORM_CARE: '교복 관리',
            SMART_PADDING_CARE: '패딩 관리',
            SMART_THIN_PADDING_DRY: '얇은 패딩 건조',
            SMART_THICK_PADDING_DRY: '두꺼운 패딩 건조',
            SMART_SILK_CARE: '실크 관리',
            SMART_YOGA_CARE: '요가/필라테스복 관리',
            SMART_YOGA_DRY: '요가/필라테스복 건조',
            SMART_SWIMWEAR_DRY: '수영복 건조',
            SMART_GOLF_CARE: '골프복 관리',
            SMART_GOLF_DRY: '골프복 건조',
            NO_ERROR: '오류 없음',
            STYLER_TE1: 'TE1',
            STYLER_TE2: 'TE2',
            STYLER_TE3: 'TE3',
            STYLER_TE4: 'TE4',
            STYLER_TE5: 'TE5',
            STYLER_E1: 'E1',
            STYLER_E2: 'E2',
            STYLER_FILL_WATER: '물보충',
            STYLER_E4: 'E4',
            STYLER_LE2: 'LE2',
            STYLER_AE: 'AE',
            STYLER_LE: 'LE',
            STYLER_DRAIN_WATER: '물버림',
            STYLER_DOOR_OPEN: 'dE',
            STYLER_DOOR_CLOSE: 'dE',
            STYLER_E6: 'E6',
            STYLER_PS: 'PS',
            STYLER_IF: 'IF',
            DOWNLOAD_CYCLE: '다운로드 코스',
        }
        for (const [value, korean] of Object.entries(expected))
            assert.equal(localizeValue(value, 'korean'), korean, value)
    })

    test('keeps the labels other appliances already use', () => {
        const expected: Record<string, string> = {
            INITIAL: '대기',
            RESERVED: '예약',
            DIAGNOSIS: '스마트 진단',
            ERROR: '오류',
            END: '완료',
            NIGHTDRY: '야간 건조',
            STEAM: '스팀',
            REFRESHING: '신선 케어',
            WOOL: '울/섬세',
            ERROR_TE1: '온도 센서 에러 (TE1)',
        }
        for (const [value, korean] of Object.entries(expected))
            assert.equal(localizeValue(value, 'korean'), korean, value)
    })

    test('names the styler and its running download course', () => {
        const config = {
            device: { name: 'LG Styler' },
            components: {
                smart_course: { platform: 'sensor', name: 'Running download course' },
                downloaded_course: { platform: 'sensor', name: 'Stored download course' },
            },
        } as unknown as DeviceDiscovery
        const localized = localizeDiscovery(config, 'korean')
        assert.equal(localized.device.name, 'LG 스타일러')
        assert.equal(localized.components.smart_course.name, '실행 중인 다운로드 코스')
        assert.equal(localized.components.downloaded_course.name, '저장된 다운로드 코스')
    })

    test('labels now shared by two values no longer reverse', () => {
        // 급속 and 정전기 제거 now name a styler course too, so the fallback reverse map
        // drops them; both belong to read-only course sensors.
        assert.equal(delocalizeValue('급속', 'korean'), '급속')
        assert.equal(delocalizeValue('정전기 제거', 'korean'), '정전기 제거')
    })
})
