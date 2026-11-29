/*
 * LG Styler S5BB_DN4, read only. Frame shapes come from this unit's frames of 2026-11-29;
 * the data offsets and code tables from anszom/rethink's S5MPC handler (commit 86035fa),
 * whose 27-byte record this model's 28 data bytes follow. LG's cloud snapshot taken at the
 * same time agreed on course, initial time, download courses and cycle energy.
 */
import { allowExtendedType } from '@/util/casting'
import type { Connection } from '../homeassistant'
import type { Metadata } from '../thinq'
import type { Device as Thinq2Device } from '../thinq2/device'
import AABBDevice from './aabb_device'
import HADevice from './base'

const STATE: Record<number, string> = {
    0: 'POWEROFF',
    1: 'STYLER_STANDBY',
    2: 'STYLING',
    3: 'PAUSE',
    4: 'STYLER_COMPLETE',
    5: 'STYLER_CHECK',
    6: 'STYLER_DIAGNOSIS',
    7: 'STORING',
    8: 'STYLER_RESERVED',
    9: 'POWER_SAVING',
    50: 'PRESTEAM',
    51: 'STYLER_REFRESHING',
    52: 'STYLER_REFRESHING',
    53: 'STYLER_REFRESHING',
    54: 'DRYING',
    55: 'DRYING',
    56: 'DRYING',
    57: 'STERILIZING',
    58: 'STYLER_COMPLETE',
    59: 'STYLER_COMPLETE',
}
const COMPLETE = new Set([4, 58, 59])

const COURSE: Record<number, string> = {
    0: 'NONE',
    1: 'STYLING_STANDARD',
    3: 'STYLING_QUICK',
    5: 'STYLING_INTENSIVE',
    6: 'STYLER_WOOL_KNIT',
    7: 'SUIT_COAT',
    8: 'FUNCTIONAL',
    11: 'SANITIZE_STANDARD',
    12: 'SANITIZE_BEDDING',
    15: 'AUTO_DRY',
    22: 'SNOW_RAIN',
    23: 'DEHUMIDIFY_120',
    24: 'DEHUMIDIFY_240',
    28: 'PADDING_CARE',
    30: 'FINE_DUST',
    31: 'VIRUS',
    32: 'JEANS_CARE',
    33: 'FUR_LEATHER_CARE',
    34: 'STATIC_REMOVAL',
}

const SMART_COURSE: Record<number, string> = {
    0: 'NONE',
    61: 'SMART_SUIT_UNIFORM_STERILIZE',
    62: 'SMART_SCARF_CARE',
    66: 'SMART_PANTS_CARE',
    67: 'SMART_QUIET_CARE',
    68: 'SMART_COAT_WARM',
    69: 'SMART_STATIC_REMOVAL',
    71: 'SMART_OLD_CLOTHES_CARE',
    73: 'SMART_BLANKET_WARM',
    75: 'SMART_DRESS_SHIRT_DRY',
    78: 'SMART_FUR_LEATHER_CARE',
    93: 'SMART_JEANS_CARE',
    94: 'SMART_BABY_CLOTHES_STERILIZE',
    95: 'SMART_DOLL_STERILIZE',
    96: 'SMART_WOOL_KNIT_DRY',
    97: 'SMART_RAINY_SEASON_DRY',
    98: 'SMART_UNIFORM_CARE',
    99: 'SMART_PADDING_CARE',
    100: 'SMART_THIN_PADDING_DRY',
    101: 'SMART_THICK_PADDING_DRY',
    102: 'SMART_SILK_CARE',
    112: 'SMART_YOGA_CARE',
    113: 'SMART_YOGA_DRY',
    114: 'SMART_SWIMWEAR_DRY',
    120: 'SMART_GOLF_CARE',
    121: 'SMART_GOLF_DRY',
}

const ERROR: Record<number, string> = {
    0: 'NO_ERROR',
    1: 'STYLER_TE1',
    2: 'STYLER_TE2',
    3: 'STYLER_TE3',
    4: 'STYLER_TE4',
    5: 'STYLER_TE5',
    6: 'STYLER_E1',
    7: 'STYLER_E2',
    8: 'STYLER_FILL_WATER',
    9: 'STYLER_E4',
    10: 'STYLER_LE2',
    11: 'STYLER_AE',
    18: 'STYLER_LE',
    23: 'NO_ERROR',
    25: 'STYLER_DRAIN_WATER',
    26: 'STYLER_DOOR_OPEN',
    31: 'STYLER_DOOR_CLOSE',
    32: 'STYLER_E6',
    33: 'STYLER_PS',
    34: 'STYLER_IF',
}

function sensor(name: string, icon: string, extra: object = {}) {
    return {
        platform: 'sensor',
        unique_id: `$deviceid-${name}`,
        state_topic: `$this/${name}`,
        name,
        icon,
        ...extra,
    }
}

function binarySensor(prop: string, name: string, icon: string, extra: object = {}) {
    return {
        platform: 'binary_sensor',
        unique_id: `$deviceid-${prop}`,
        state_topic: `$this/${prop}`,
        name,
        icon,
        ...extra,
    }
}

function mapped(map: Record<number, string>, raw: number) {
    return map[raw] ?? `RAW_${raw}`
}

const DURATION = { device_class: 'duration', unit_of_measurement: 'min' }

export default class Device extends AABBDevice {
    constructor(HA: Connection, thinq: Thinq2Device, meta: Metadata) {
        super(HA, thinq)
        this.setConfig(
            allowExtendedType({
                ...HADevice.config(meta, { name: 'LG Styler' }),
                components: {
                    power: binarySensor('power', 'Power', 'mdi:hanger'),
                    run_completed: binarySensor('run_completed', 'Run completed', 'mdi:check-circle-outline'),
                    status: sensor('status', 'mdi:state-machine'),
                    previous_status: sensor('previous_status', 'mdi:history'),
                    remaining_time: sensor('remaining_time', 'mdi:timer-outline', DURATION),
                    initial_time: sensor('initial_time', 'mdi:clock-start', DURATION),
                    reserve_time: sensor('reserve_time', 'mdi:clock-outline', DURATION),
                    course: sensor('course', 'mdi:hanger'),
                    smart_course: sensor('smart_course', 'mdi:download-circle', { name: 'Running download course' }),
                    downloaded_course: sensor('downloaded_course', 'mdi:download-circle-outline', {
                        name: 'Stored download course',
                    }),
                    error: binarySensor('error', 'error', 'mdi:alert-circle-outline', { device_class: 'problem' }),
                    error_message: sensor('error_message', 'mdi:alert-circle-outline'),
                    remote_start: binarySensor('remote_start', 'Remote start', 'mdi:remote'),
                    child_lock: binarySensor('child_lock', 'Child lock', 'mdi:lock-outline'),
                    // The last completed cycle's figure (LG's energyMonitoring), not a meter.
                    cycle_energy: sensor('cycle_energy', 'mdi:lightning-bolt', {
                        name: 'Cycle energy',
                        device_class: 'energy',
                        unit_of_measurement: 'Wh',
                    }),
                },
            }),
        )
    }

    // A chunk is `<x> 1c <28 data bytes>`; data byte d is chunk byte d + 2.
    private processChunk(chunk: Buffer) {
        if (chunk[1] !== 0x1c) return
        const d = (i: number) => chunk[i + 2]

        const state = d(0)
        const complete = COMPLETE.has(state)
        this.publishProperty('power', state === 0 ? 'OFF' : 'ON')
        this.publishProperty('status', mapped(STATE, state))
        this.publishProperty('previous_status', mapped(STATE, d(7)))
        this.publishProperty('run_completed', complete ? 'ON' : 'OFF')
        // The appliance holds 1 minute after completion and at power-off (S5MPC).
        this.publishProperty('remaining_time', state === 0 || complete ? 0 : d(1) * 60 + d(2))
        this.publishProperty('initial_time', d(3) * 60 + d(4))
        this.publishProperty('reserve_time', d(12) * 60 + d(13))
        // While a smart course is set (running or selected) the course byte holds its base id.
        this.publishProperty('course', d(20) !== 0 ? 'DOWNLOAD_CYCLE' : mapped(COURSE, d(5)))
        this.publishProperty('smart_course', mapped(SMART_COURSE, d(20)))
        this.publishProperty('downloaded_course', mapped(SMART_COURSE, d(24)))
        const error = d(6)
        this.publishProperty('error', error === 0 || error === 23 ? 'OFF' : 'ON')
        this.publishProperty('error_message', mapped(ERROR, error))
        this.publishProperty('remote_start', (d(14) & 0x08) !== 0 ? 'ON' : 'OFF')
        this.publishProperty('child_lock', (d(14) & 0x01) !== 0 ? 'ON' : 'OFF')
        this.publishProperty('cycle_energy', d(17) * 256 + d(18))
    }

    processAABB(buf: Buffer) {
        if (buf[0] !== 0x31) return
        if (buf[1] === 0xeb && buf.length === 32) this.processChunk(buf.subarray(2, 32))
        // Two chunks: the second is the newer one.
        else if (buf[1] === 0xec && buf.length === 62) this.processChunk(buf.subarray(32, 62))
    }
}
