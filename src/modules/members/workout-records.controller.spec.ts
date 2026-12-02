/**
 * 라우트 선언 순서 회귀 테스트.
 * `@Get(":id")`가 `one-rep-max` 등 정적 경로보다 먼저 선언되면 Express가 ':id'로 가로채
 * 1RM 조회가 항상 "운동 기록을 찾을 수 없습니다" 404가 되던 버그를 막는다.
 */
import { WorkoutRecordsController } from "./workout-records.controller";

const PATH_METADATA = "path";
const METHOD_METADATA = "method";
const GET = 0;

describe("WorkoutRecordsController 라우트 순서", () => {
  it("GET :id 는 모든 정적 GET 경로 뒤에 선언된다", () => {
    const proto = WorkoutRecordsController.prototype;
    const getPaths = Object.getOwnPropertyNames(proto)
      .map((name) => proto[name])
      .filter((fn) => typeof fn === "function" && Reflect.getMetadata(METHOD_METADATA, fn) === GET)
      .map((fn) => Reflect.getMetadata(PATH_METADATA, fn) as string);

    const idIndex = getPaths.indexOf(":id");
    expect(idIndex).toBeGreaterThanOrEqual(0);
    expect(getPaths.indexOf("one-rep-max")).toBeLessThan(idIndex);
    expect(getPaths.indexOf("strength-progress")).toBeLessThan(idIndex);
  });
});
