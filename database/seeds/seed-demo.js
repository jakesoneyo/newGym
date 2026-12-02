/**
 * 데모 데이터 시드/갱신 스크립트 (멱등) — 사용: npm run seed:demo (DATABASE_URL 필요)
 *
 * 1) 빅3 운동(exercises) + 체중별 기준표(strength_standards): 레벨 측정기·1RM 판정의 전제 데이터
 * 2) 데모 회원 15명의 날짜를 "지금" 기준으로 재정렬 — 시드가 특정 시점에 고정되면
 *    시간이 지나 전원이 "비활성(30일+ 미평가)"으로 보이므로, 회원별 마지막 활동일을 상대값으로 맞춘다.
 * 3) 목표/위험 상태/진행률 정합성, 운동 기록(1RM)을 채운다.
 * 재실행해도 같은 결과(회원별 마지막 활동일을 기준으로 이동량을 계산하므로 이미 맞으면 이동 0).
 */
const { Client } = require("pg");

const SCHEMA = process.env.DB_SCHEMA || "newgym";
const DAY = 86400000;

// last: 마지막 평가/세션이 며칠 전인가. pos: 근력 수준(0~5, 기준표 레벨 사이 보간)
const SPEC = {
  이서연: {
    last: 36,
    type: "STRENGTH_UP",
    label: "벤치프레스 1RM 향상",
    unit: "kg",
    start: 35,
    cur: 40,
    target: 50,
    progress: 33,
    risk: "YELLOW",
    pos: 2.0,
    comment: "벤치 1RM이 꾸준히 오르는 중이에요. 다시 나와서 측정해봐요!",
  },
  박도윤: {
    last: 3,
    type: "MAINTENANCE",
    label: "체중 유지",
    unit: "kg",
    start: 85,
    cur: 85.1,
    target: 85,
    progress: 90,
    risk: "GREEN",
    pos: 2.5,
    comment: "체중과 근량 모두 안정적입니다.",
  },
  최지훈: {
    last: 2,
    type: "MAINTENANCE",
    label: "재활 후 코어강화 유지",
    unit: "kg",
    start: 82,
    cur: 81.9,
    target: 82,
    progress: 70,
    risk: "GREEN",
    pos: 2.3,
    comment: "코어 안정성이 눈에 띄게 좋아졌어요.",
  },
  강수빈: {
    last: 9,
    type: "WEIGHT_LOSS",
    label: "바디프로필 준비",
    unit: "kg",
    start: 72,
    cur: 70.5,
    target: 62,
    progress: 15,
    risk: "YELLOW",
    pos: 1.8,
    decline: true,
    comment: "최근 컨디션이 떨어졌어요. 식단 점검이 필요합니다.",
  },
  임채원: {
    last: 5,
    type: "MAINTENANCE",
    label: "체형 유지관리",
    unit: "kg",
    start: 55,
    cur: 54.9,
    target: 55,
    progress: 85,
    risk: "GREEN",
    pos: 2.2,
    comment: "유지가 아주 잘 되고 있어요.",
  },
  한지민: {
    last: 1,
    type: "MAINTENANCE",
    label: "복귀 트레이닝 유지",
    unit: "kg",
    start: 60,
    cur: 59.9,
    target: 60,
    progress: 75,
    risk: "GREEN",
    pos: 1.9,
    comment: "복귀 후 페이스가 좋습니다.",
  },
  배준형: {
    last: 10,
    type: "MAINTENANCE",
    label: "바디프로필 유지관리",
    unit: "kg",
    start: 78,
    cur: 77.9,
    target: 78,
    progress: 90,
    risk: "GREEN",
    pos: 3.2,
    comment: "컨디션 최상! 이대로 가요.",
  },
  문소영: {
    last: 12,
    type: "MAINTENANCE",
    label: "산후 회복 유지관리",
    unit: "kg",
    start: 62,
    cur: 62.1,
    target: 62,
    progress: 65,
    risk: "GREEN",
    pos: 1.6,
    comment: "무리하지 않고 꾸준히 회복 중입니다.",
  },
  오승우: {
    last: 9,
    type: "STRENGTH_UP",
    label: "벌크업/근비대",
    unit: "kg",
    start: 300,
    cur: 330,
    target: 350,
    progress: 60,
    risk: "GREEN",
    pos: 3.0,
    comment: "3대 합계가 빠르게 늘고 있어요.",
  },
  서예은: {
    last: 2,
    type: "STRENGTH_UP",
    label: "벌크업/근비대",
    unit: "kg",
    start: 100,
    cur: 100,
    target: 130,
    progress: 0,
    risk: "FOUNDATION",
    pos: 1.0,
    comment: "첫 측정을 마쳤어요. 함께 시작해봐요!",
  },
  신동혁: {
    last: 3,
    type: "ENDURANCE",
    label: "지구력/컨디셔닝 강화",
    unit: "초",
    start: 240,
    cur: 240,
    target: 180,
    progress: 0,
    risk: "FOUNDATION",
    pos: 1.2,
    comment: "첫 측정을 마쳤어요. 함께 시작해봐요!",
  },
  권나윤: {
    last: 4,
    type: "WEIGHT_LOSS",
    label: "체중 감량",
    unit: "kg",
    start: 58,
    cur: 58,
    target: 53,
    progress: 0,
    risk: "FOUNDATION",
    pos: 1.2,
    comment: "첫 측정을 마쳤어요. 함께 시작해봐요!",
  },
  김민준: {
    last: 6,
    type: "WEIGHT_LOSS",
    label: "체중 감량",
    unit: "kg",
    start: 78,
    cur: 76.6,
    target: 70,
    progress: 18,
    risk: "YELLOW",
    pos: 2.0,
    comment: "체중이 꾸준히 줄고 있어요.",
  },
  윤도현: {
    last: 2,
    type: "ENDURANCE",
    label: "지구력/컨디셔닝 강화",
    unit: "초",
    start: 180,
    cur: 156,
    target: 150,
    progress: 80,
    risk: "YELLOW",
    pos: 2.4,
    comment: "스텝테스트 기록이 크게 단축됐어요. 무릎 상태는 계속 체크합니다.",
  },
  정하윤: {
    last: 41,
    type: "WEIGHT_LOSS",
    label: "체중 감량",
    unit: "kg",
    start: 68,
    cur: 68.5,
    target: 60,
    progress: 0,
    risk: "RED",
    pos: 1.4,
    comment: "최근 체중이 정체돼 있어요. 연락 드릴게요.",
  },
};

const LIFTS = [
  {
    key: "BENCH",
    name: "벤치프레스",
    en: "Bench Press",
    category: "UPPER",
    part: "가슴",
    m: {
      MALE: [0.5, 0.75, 1.25, 1.75, 2],
      FEMALE: [0.25, 0.5, 0.75, 1.25, 1.5],
    },
  },
  {
    key: "SQUAT",
    name: "스쿼트",
    en: "Squat",
    category: "LOWER",
    part: "하체",
    m: {
      MALE: [0.75, 1.25, 1.75, 2.5, 3],
      FEMALE: [0.5, 0.75, 1.25, 1.75, 2.5],
    },
  },
  {
    key: "DEAD",
    name: "데드리프트",
    en: "Deadlift",
    category: "LOWER",
    part: "등",
    m: { MALE: [1, 1.5, 2, 2.75, 3.5], FEMALE: [0.5, 1, 1.5, 2, 3] },
  },
];
const LEVELS = ["BEGINNER", "NOVICE", "INTERMEDIATE", "ADVANCED", "ELITE"];
const round25 = (v) => Math.round(v / 2.5) * 2.5;

/** 체중 밴드 40~190kg(10kg 간격) 중 체중이 속하는 밴드의 기준 무게 5단계 */
const standardKg = (lift, gender, bw) =>
  lift.m[gender].map((mult) => round25(mult * (Math.floor(bw / 10) * 10 + 5)));

async function seedExercises(db) {
  for (const l of LIFTS) {
    const { rows } = await db.query(
      `INSERT INTO exercises (id, name, name_en, category, body_part, unit, is_active)
       SELECT gen_random_uuid(), $1::varchar, $2::varchar, $3::exercises_category_enum, $4::varchar, 'kg', true
       WHERE NOT EXISTS (SELECT 1 FROM exercises WHERE name_en = $2::varchar) RETURNING id`,
      [l.name, l.en, l.category, l.part],
    );
    if (rows.length === 0) continue;
    // 신규 운동일 때만 기준표 삽입(재실행 시 중복 방지). 왕복을 줄이려 한 번에 다중 행 삽입
    const values = [];
    for (const gender of ['MALE', 'FEMALE']) {
      for (let min = 40; min < 200; min += 10) {
        standardKg(l, gender, min).forEach((kg, i) =>
          values.push(`('${rows[0].id}','BODYWEIGHT',${min},${min + 9.99},'${gender}','${LEVELS[i]}',${kg})`));
      }
    }
    await db.query(`INSERT INTO strength_standards (exercise_id, standard_type, bodyweight_min, bodyweight_max, gender, level, weight_kg) VALUES ${values.join(',')}`);
  }
}

async function shiftDates(db, memberId, last) {
  const { rows } = await db.query(
    `SELECT GREATEST((SELECT max(assessed_at) FROM assessments WHERE member_id=$1 AND deleted_at IS NULL),
                     (SELECT max(session_date)::timestamp FROM pt_sessions WHERE member_id=$1)) AS latest`,
    [memberId],
  );
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const target = new Date(today.getTime() - last * DAY);
  let days = 0;
  if (rows[0].latest) {
    const latest = new Date(rows[0].latest);
    latest.setUTCHours(0, 0, 0, 0);
    days = Math.round((target - latest) / DAY);
  }
  const iv = "make_interval(days => $2::int)";
  const p = [memberId, days];
  await db.query(
    `UPDATE assessments SET assessed_at = assessed_at + ${iv} WHERE member_id=$1`,
    p,
  );
  await db.query(
    `UPDATE pt_sessions SET session_date = session_date + ${iv} WHERE member_id=$1`,
    p,
  );
  await db.query(
    `UPDATE injury_histories SET date = date + ${iv} WHERE member_id=$1`,
    p,
  );
  await db.query(
    `UPDATE memberships SET purchase_date = purchase_date + ${iv}, expiry_date = expiry_date + ${iv} WHERE member_id=$1`,
    p,
  );
  await db.query(
    `UPDATE members SET join_date = join_date + ${iv} WHERE id=$1`,
    p,
  );
  await db.query(
    `UPDATE pt_usages SET last_used_date = last_used_date + ${iv} WHERE member_id=$1 AND last_used_date IS NOT NULL`,
    p,
  );
  await db.query(
    `UPDATE program_milestones SET target_date = target_date + ${iv}, achieved_at = achieved_at + ${iv}
     WHERE membership_id IN (SELECT id FROM memberships WHERE member_id=$1)`,
    p,
  );
  return target;
}

/** 스냅샷 일자를 평가 일자순으로 재배치(assessment_id는 UNIQUE라 건드리지 않음): 점수 오름차순=시간순(성장), decline 회원만 역순(하락) */
async function alignSnapshots(db, memberId, decline) {
  const as = (
    await db.query(
      "SELECT id, assessed_at FROM assessments WHERE member_id=$1 AND deleted_at IS NULL ORDER BY assessed_at",
      [memberId],
    )
  ).rows;
  const sn = (
    await db.query(
      "SELECT id FROM ability_snapshots WHERE member_id=$1 ORDER BY total_score " +
        (decline ? "DESC" : "ASC"),
      [memberId],
    )
  ).rows;
  for (let i = 0; i < Math.min(as.length, sn.length); i++) {
    await db.query(
      "UPDATE ability_snapshots SET assessed_at=$1 WHERE id=$2",
      [as[i].assessed_at, sn[i].id],
    );
  }
}

/** 평가가 한 번도 없는 신규 회원에게 초기 평가 1건 부여(빈 헥사곤/404 방지) */
async function ensureInitialAssessment(db, memberId, at) {
  const { rows } = await db.query(
    "SELECT 1 FROM assessments WHERE member_id=$1 AND deleted_at IS NULL",
    [memberId],
  );
  if (rows.length) return;
  const a = (
    await db.query(
      `INSERT INTO assessments (id, member_id, assessment_type, is_initial, assessed_at)
     VALUES (gen_random_uuid(), $1, 'INITIAL', true, $2) RETURNING id`,
      [memberId, at],
    )
  ).rows[0];
  await db.query(
    `INSERT INTO ability_snapshots (id, assessment_id, member_id, assessed_at, version, strength_score, cardio_score, endurance_score, flexibility_score, body_score, stability_score, total_score)
     VALUES (gen_random_uuid(), $1, $2, $3, 'v1', 42, 48, 45, 60, 50, 48, 48)`,
    [a.id, memberId, at],
  );
}

async function seedWorkouts(db, adminUserId, member, spec, latest) {
  await db.query(
    "DELETE FROM workout_records WHERE member_id=$1 AND trainer_comment='demo-seed'",
    [member.id],
  );
  const gender = member.gender || "MALE";
  const bw = member.weight || 70;
  const count = spec.risk === "FOUNDATION" ? 2 : 6;
  for (const lift of LIFTS) {
    const std = standardKg(lift, gender, bw);
    const lo = Math.min(Math.floor(spec.pos), 4);
    const base =
      std[lo] + (std[Math.min(lo + 1, 4)] - std[lo]) * (spec.pos - lo);
    for (let i = 0; i < count; i++) {
      const reps = i % 2 ? 8 : 5;
      // 오래된 기록일수록 최대 12% 낮게 — 시간에 따른 성장 곡선
      const target1rm =
        base * (1 - 0.12 * ((count - 1 - i) / Math.max(count - 1, 1)));
      const weight = Math.max(round25(target1rm / (1 + reps / 30)), 20);
      const oneRm = Math.round(weight * (1 + reps / 30) * 100) / 100;
      const sets = 3 + (i % 2);
      const date = new Date(latest.getTime() - (count - 1 - i) * 14 * DAY);
      const level = LEVELS.filter((_, k) => oneRm >= std[k]).pop() || null;
      await db.query(
        `INSERT INTO workout_records (id, user_id, member_id, workout_date, body_part, exercise_name, weight, reps, sets, volume, workout_type, trainer_comment, one_rep_max, relative_strength, strength_level)
         VALUES (gen_random_uuid(), $1, $2, $3, $4, $5, $6, $7, $8, $9, $10::workout_records_workout_type_enum, 'demo-seed', $11, $12, $13::workout_records_strength_level_enum)`,
        [
          adminUserId,
          member.id,
          date,
          lift.part,
          lift.name,
          weight,
          reps,
          sets,
          weight * reps * sets,
          i % 2 ? "PERSONAL" : "PT",
          oneRm,
          Math.round((oneRm / bw) * 10000) / 100,
          level,
        ],
      );
    }
  }
}

async function main() {
  const db = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  await db.connect();
  await db.query(`SET search_path TO ${SCHEMA}, public`);
  try {
    await db.query("BEGIN");
    await seedExercises(db);
    const admin = (await db.query("SELECT id FROM users WHERE email='admin'"))
      .rows[0];
    const members = (
      await db.query(
        "SELECT id, name, gender, weight FROM members WHERE deleted_at IS NULL AND name = ANY($1)",
        [Object.keys(SPEC)],
      )
    ).rows;
    for (const m of members) {
      const s = SPEC[m.name];
      const latest = await shiftDates(db, m.id, s.last);
      await ensureInitialAssessment(db, m.id, latest);
      await alignSnapshots(db, m.id, !!s.decline);
      const weightGoal = s.unit === "kg" && s.type !== "STRENGTH_UP";
      await db.query(
        `UPDATE memberships SET main_goal_type=$2, main_goal_label=$3, target_unit=$4, start_value=$5, current_value=$6, target_value=$7,
           current_progress=$8, risk_status=$9, last_measurement_at=$10,
           expiry_date = GREATEST(expiry_date, CURRENT_DATE + 14)
         WHERE member_id=$1 AND status='ACTIVE'`,
        [
          m.id,
          s.type,
          s.label,
          s.unit,
          s.start,
          s.cur,
          s.target,
          s.progress,
          s.risk,
          latest,
        ],
      );
      // 목록의 "핵심 목표"와 상세 MAIN GOAL이 같은 값을 쓰도록 members.goal도 라벨로 통일
      await db.query(
        "UPDATE members SET goal=$2, goal_progress=$3, goal_trainer_comment=$4, weight=COALESCE($5, weight) WHERE id=$1",
        [m.id, s.label, s.progress, s.comment, weightGoal ? s.cur : null],
      );
      await seedWorkouts(
        db,
        admin.id,
        { ...m, weight: weightGoal ? s.cur : m.weight },
        s,
        latest,
      );
    }
    await db.query("COMMIT");
    console.log(`seed-demo 완료: 회원 ${members.length}명`);
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
