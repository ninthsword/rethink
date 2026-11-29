import assert from 'node:assert/strict'
import { test } from 'node:test'
import AABBDevice from '@/cloud/devices/aabb_device'
import DUT from '@/cloud/devices/S5BB_DN4'
import type { Metadata } from '@/cloud/thinq'
import { buf, MockHAConnection, MockThinq2Device } from '@/tests/helpers/mocks'
import { localizeDiscovery } from '@/util/ha_locale'

const META: Metadata = { modelId: 'S5BB_DN4', modelName: 'S5BB_DN4', swVersion: '1.0' }

// Frames recorded from the styler on 2026-11-29 (UTC times).
const EC_031440 = buf(
    'AA4231EC081C370006003B1C00360000000000000800000000006300000163420000021C380001003B1C003700000000000028000000000063000001634200004BBB',
)
const EB_031805 = buf('AA2431EB001C01012C012C0C0000000000000000200000020800000000016342000068BB')
const EC_032030 = buf(
    'AA4231EC001C01012C012C0C00000000000000002000000208000000000163420000001C01002200220700000000000000002000000208000000000163420000C1BB',
)
// The newer chunk has a smart course selected while the styler stands by (d0 1, d5 28, d20 99).
const EC_032034 = buf(
    'AA4231EC001C01003B003B0800000000000000002000000208000000000163420000001C01003B003B1C0000000000000000200000020800630000016342000003BB',
)
const EC_033008 = buf(
    'AA4231EC001C01002700270100000000000000002000000208000000000163420000001C0100140014030000000000000000200000020800000000016342000008BB',
)
const NON_STATE_FRAMES = [
    'AA0031B200081C370006003B1C00360000000000000800000000006300000163420000D9BB',
    'AA09317200000003BB',
    'AA09317200C8004BBB',
    'AACE31EC021C380001003B1C00370000000000002800000000006300000163420000A6BB0000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000031C000001003B0000380000000000002000000208000000000163420000450301010700000000F06500FC500000F1FF2E003D0039F110000000FF0000FFFFFFFFFF000022004C070F000000000000000008000100000000000000467F323D0C464006001CBB',
    'AA8831E1011C32003B003B1C00010000000000002000000000006300000163420000031C000001003B0000380000000000002000000208000000000163420000450301010700000000F06500FC500000F1FF2E003D0039F110000000FF0000FFFFFFFFFF000022004C070F000000000000000008000100000000000000467F323D0C46400600D9BB',
    'AA0031B200031C000001003B0000380000000000002000000208000000000163420000450301010700000000F06500FC500000F1FF2E003D0039F110000000FF0000FFFFFFFFFF000022004C070F000000000000000008000100000000000000467F323D0C464006009FBB',
    'AA083100240052BB',
]

function setup() {
    const ha = new MockHAConnection()
    // The mock keeps only the latest value per property; record every course publication too.
    const courses: (string | number)[] = []
    const publish = ha.publishProperty.bind(ha)
    ha.publishProperty = (id, property, value) => {
        if (property === 'course') courses.push(value)
        publish(id, property, value)
    }
    const thinq = new MockThinq2Device('styler-id', META)
    const device = new DUT(ha.asConnection(), thinq, META)
    return { ha, thinq, device, courses, props: () => ha.devices['styler-id'].properties }
}

/** A valid chunk (tag 0x1c) whose 28 data bytes are given by offset. */
function chunk(data: Record<number, number>, tag = 0x1c) {
    const c = Buffer.alloc(30)
    c[1] = tag
    for (const [offset, value] of Object.entries(data)) c[Number(offset) + 2] = value
    return c
}

/** Wraps an inner payload as `aa <len> ... <checksum> bb`; the checksum is not checked. */
function frame(...parts: Buffer[]) {
    const inner = Buffer.concat(parts)
    return Buffer.concat([Buffer.from([0xaa, inner.length + 4]), inner, Buffer.from([0x00, 0xbb])])
}

/** An eb frame around one chunk whose 28 data bytes are given by offset. */
function chunkFrame(data: Record<number, number>, tag = 0x1c) {
    return frame(Buffer.from([0x31, 0xeb]), chunk(data, tag))
}

function decode(data: Record<number, number>) {
    const { thinq, props } = setup()
    thinq.emit('data', chunkFrame(data))
    return props()
}

test('S5BB_DN4 is an AABB handler named LG Styler', () => {
    const { ha, device } = setup()
    assert.ok(device instanceof AABBDevice)
    const config = ha.devices['styler-id'].config
    assert.ok(config)
    assert.equal(config.device.name, 'LG Styler')
    assert.equal(localizeDiscovery(config, 'korean').device.name, 'LG 스타일러')
})

test('S5BB_DN4 decodes the 03:30:08 frame', () => {
    const { thinq, props } = setup()
    thinq.emit('data', EC_033008)
    const p = props()
    assert.equal(p.status, 'STYLER_STANDBY')
    assert.equal(p.previous_status, 'POWEROFF')
    assert.equal(p.power, 'ON')
    assert.equal(p.course, 'STYLING_QUICK')
    assert.equal(p.initial_time, 20)
    assert.equal(p.remaining_time, 20)
    assert.equal(p.downloaded_course, 'SMART_PADDING_CARE')
    assert.equal(p.smart_course, 'NONE')
    assert.equal(p.cycle_energy, 520)
    assert.equal(p.error_message, 'NO_ERROR')
    assert.equal(p.error, 'OFF')
    assert.equal(p.remote_start, 'OFF')
    assert.equal(p.child_lock, 'OFF')
})

test('S5BB_DN4 decodes the 03:14:40 frame while a smart course dries', () => {
    const { thinq, props } = setup()
    thinq.emit('data', EC_031440)
    const p = props()
    assert.equal(p.status, 'DRYING')
    assert.equal(p.previous_status, 'DRYING')
    assert.equal(p.remaining_time, 1)
    assert.equal(p.initial_time, 59)
    assert.equal(p.course, 'DOWNLOAD_CYCLE')
    assert.equal(p.smart_course, 'SMART_PADDING_CARE')
    assert.equal(p.remote_start, 'ON')
    assert.equal(p.cycle_energy, 0)
})

test('S5BB_DN4 decodes the 03:20:34 frame with a smart course selected in standby', () => {
    const { thinq, props } = setup()
    thinq.emit('data', EC_032034)
    const p = props()
    assert.equal(p.status, 'STYLER_STANDBY')
    assert.equal(p.course, 'DOWNLOAD_CYCLE')
    assert.equal(p.smart_course, 'SMART_PADDING_CARE')
})

test('S5BB_DN4 decodes one eb chunk and only the newer of two ec chunks', () => {
    const eb = setup()
    eb.thinq.emit('data', EB_031805)
    assert.equal(eb.props().course, 'SANITIZE_BEDDING')
    assert.equal(eb.props().initial_time, 104)

    // The first chunk holds course 12, the second course 7.
    const ec = setup()
    ec.thinq.emit('data', EC_032030)
    assert.equal(ec.props().course, 'SUIT_COAT')
    assert.deepEqual(ec.courses, ['SUIT_COAT'])
})

test('S5BB_DN4 ignores a frame that fails any one framing check', () => {
    const older = chunk({ 0: 1, 5: 12 })
    const newer = chunk({ 0: 1, 5: 7 })
    const valid = [frame(Buffer.from([0x31, 0xeb]), newer), frame(Buffer.from([0x31, 0xec]), older, newer)]
    for (const f of valid) {
        const { thinq, props } = setup()
        thinq.emit('data', f)
        assert.equal(props().course, 'SUIT_COAT')
    }

    const invalid: Record<string, Buffer> = {
        'first byte 0x32': frame(Buffer.from([0x32, 0xeb]), newer),
        'eb of length 31': frame(Buffer.from([0x31, 0xeb]), newer.subarray(0, 29)),
        'eb of length 33': frame(Buffer.from([0x31, 0xeb]), newer, Buffer.from([0x00])),
        'ec of length 61': frame(Buffer.from([0x31, 0xec]), older, newer.subarray(0, 29)),
        'ec of length 63': frame(Buffer.from([0x31, 0xec]), older, newer, Buffer.from([0x00])),
        'seq 0xed': frame(Buffer.from([0x31, 0xed]), older, newer),
        'seq 0xea': frame(Buffer.from([0x31, 0xea]), newer),
        'newer chunk untagged': frame(Buffer.from([0x31, 0xec]), older, chunk({ 0: 1, 5: 7 }, 0x1d)),
    }
    for (const [label, f] of Object.entries(invalid)) {
        const { thinq, props, courses } = setup()
        thinq.emit('data', f)
        assert.deepEqual(props(), {}, label)
        assert.deepEqual(courses, [], label)
    }
})

test('S5BB_DN4 publishes nothing for frames that are not state frames', () => {
    for (const hex of NON_STATE_FRAMES) {
        const { thinq, props } = setup()
        thinq.emit('data', buf(hex))
        assert.deepEqual(props(), {}, hex.slice(0, 12))
    }
    const { thinq, props } = setup()
    thinq.emit('data', chunkFrame({ 0: 1 }, 0x1d))
    assert.deepEqual(props(), {})
})

test('S5BB_DN4 maps every state code', () => {
    const states: Record<number, string> = {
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
        42: 'RAW_42',
    }
    for (const [code, value] of Object.entries(states)) {
        const state = Number(code)
        const p = decode({ 0: state, 1: 0, 2: 1, 7: state })
        const complete = state === 4 || state === 58 || state === 59
        assert.equal(p.status, value, code)
        assert.equal(p.previous_status, value, code)
        assert.equal(p.power, state === 0 ? 'OFF' : 'ON', code)
        assert.equal(p.run_completed, complete ? 'ON' : 'OFF', code)
        assert.equal(p.remaining_time, state === 0 || complete ? 0 : 1, code)
    }
})

test('S5BB_DN4 decodes times, courses, errors and flags', () => {
    const times = decode({ 0: 2, 1: 1, 2: 5, 3: 2, 4: 10, 12: 3, 13: 30 })
    assert.equal(times.remaining_time, 65)
    assert.equal(times.initial_time, 130)
    assert.equal(times.reserve_time, 210)

    assert.equal(decode({ 5: 10, 20: 61 }).course, 'DOWNLOAD_CYCLE')
    assert.equal(decode({ 5: 17, 20: 61 }).course, 'DOWNLOAD_CYCLE')
    assert.equal(decode({ 5: 17, 20: 61 }).smart_course, 'SMART_SUIT_UNIFORM_STERILIZE')
    assert.equal(decode({ 5: 34 }).course, 'STATIC_REMOVAL')
    assert.equal(decode({ 5: 2 }).course, 'RAW_2')
    assert.equal(decode({ 20: 7 }).smart_course, 'RAW_7')
    assert.equal(decode({ 24: 121 }).downloaded_course, 'SMART_GOLF_DRY')
    assert.equal(decode({ 24: 200 }).downloaded_course, 'RAW_200')

    const cleared = decode({ 6: 23 })
    assert.equal(cleared.error_message, 'NO_ERROR')
    assert.equal(cleared.error, 'OFF')
    const water = decode({ 6: 8 })
    assert.equal(water.error_message, 'STYLER_FILL_WATER')
    assert.equal(water.error, 'ON')
    const unknown = decode({ 6: 12 })
    assert.equal(unknown.error_message, 'RAW_12')
    assert.equal(unknown.error, 'ON')

    const distinct = decode({ 0: 57, 7: 50 })
    assert.equal(distinct.status, 'STERILIZING')
    assert.equal(distinct.previous_status, 'PRESTEAM')

    // A smart course only selected in standby overrides the course too.
    const selected = decode({ 0: 1, 5: 28, 20: 99 })
    assert.equal(selected.status, 'STYLER_STANDBY')
    assert.equal(selected.course, 'DOWNLOAD_CYCLE')
    assert.equal(selected.smart_course, 'SMART_PADDING_CARE')
    // d20 = 1 is LG's panel pseudo-course, accepted as a set smart course.
    const panel = decode({ 0: 1, 5: 3, 20: 1 })
    assert.equal(panel.course, 'DOWNLOAD_CYCLE')
    assert.equal(panel.smart_course, 'RAW_1')

    const lock = decode({ 14: 0x01 })
    assert.equal(lock.child_lock, 'ON')
    assert.equal(lock.remote_start, 'OFF')
    const remote = decode({ 14: 0x08 })
    assert.equal(remote.child_lock, 'OFF')
    assert.equal(remote.remote_start, 'ON')

    assert.equal(decode({ 17: 0xff, 18: 0xff }).cycle_energy, 65535)
})

test('S5BB_DN4 exposes read-only sensors with Korean names', () => {
    const { ha } = setup()
    const config = ha.devices['styler-id'].config
    assert.ok(config)
    const components = config.components as Record<string, Record<string, unknown>>
    for (const component of Object.values(components)) {
        assert.ok(component.platform === 'sensor' || component.platform === 'binary_sensor')
        assert.equal(component.command_topic, undefined)
    }
    for (const key of ['status', 'previous_status', 'course', 'smart_course', 'downloaded_course', 'error_message']) {
        assert.equal(components[key].platform, 'sensor', key)
        assert.equal(components[key].options, undefined, key)
        assert.equal(components[key].device_class, undefined, key)
    }
    assert.equal(components.error.device_class, 'problem')
    assert.equal(components.cycle_energy.device_class, 'energy')
    assert.equal(components.cycle_energy.unit_of_measurement, 'Wh')
    assert.equal(components.cycle_energy.state_class, undefined)

    const names = Object.fromEntries(
        Object.entries(localizeDiscovery(config, 'korean').components).map(([key, c]) => [key, c.name]),
    )
    assert.deepEqual(names, {
        power: '전원',
        run_completed: '운전 완료',
        status: '상태',
        previous_status: '이전 상태',
        remaining_time: '남은 시간',
        initial_time: '전체 시간',
        reserve_time: '예약 시간',
        course: '코스',
        smart_course: '실행 중인 다운로드 코스',
        downloaded_course: '저장된 다운로드 코스',
        error: '오류',
        error_message: '오류 내용',
        remote_start: '원격 시작',
        child_lock: '버튼 잠금',
        cycle_energy: '회차 전력 사용량',
    })
})
