var BallGameMatch = (function(exports) {
	Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
	var SEAT_SPACING = 12.99875;
	var ROW = 13;
	var WALKWAY = 12;
	/** Rows in the first and second tier. */
	var FIRST_ROWS = 4;
	var CROWD = {
		/** Rows in full light. */
		thirdLitRows: 6,
		/** Rows after those, over which the light fades to black. */
		thirdFadeRows: 9,
		/** How much it moves at the front, next to the other tiers' 1. */
		thirdMove: .7,
		/** Where the last movement stops. Has to be before the light is gone. */
		thirdStillRow: 11,
		/** Where the window cuts the third tier off, it fades out over this distance instead. */
		windowFade: 22,
		/** How far fans shift about in their seats, and how quickly (1 is about once every 3 seconds). */
		sway: 1.25,
		swayPace: 1.3,
		/** How far fans lean in when they are excited. */
		lean: 1.6,
		/** The share of fans who hold up a light, and how much of the time they don't (0 to 1). */
		lights: .14,
		lightRest: .965,
		/** Seconds between generations. */
		generation: .23,
		/** Groups of fans that start something new each generation, and how many more near a goal. */
		starts: 20,
		startsNearGoal: 18,
		/** How fast a fan lights up and goes dark, per second. Higher is snappier; too high looks like flashing. */
		lightUp: 5,
		goDark: 2.7,
		/** The ball: how far away fans notice it, how much they light up, and how much they lean. */
		ballReach: 270,
		ballLight: .48,
		ballLean: .7,
		/** A shot: how fast the ball must be, how far out it counts, and how much the stand behind the goal lights up. */
		shotSpeed: 150,
		shotRange: 460,
		shotLight: .55,
		/** A goal: how much the scorers' fans light up, and for how many seconds. */
		goalLight: .52,
		goalSeconds: 6.5,
		/**
		* Fans on the other side take the scorers' colour for this many seconds, then go back one by
		* one over the next few. Play starts again after 4, so most are back by then. However big the
		* goal is, only the cheering lasts longer.
		*/
		goalColour: 2,
		goalColourBack: 2.1,
		/** A Mexican wave: chance per second when play is quiet, and how much fans light up as it passes. */
		waveChance: .14,
		waveLight: .6,
		/** Seconds for the mood to change most of the way. */
		moodSeconds: 3,
		/** The share of fans who are on their feet, how high, and how much of that shows as light. */
		moodUp: .5,
		moodLean: .75,
		moodLight: .36,
		/** How far towards the end-of-match jump they get. */
		moodJump: .6,
		/** Seconds taken off each generation, and more groups that start something new. */
		moodGeneration: .05,
		moodStarts: 10,
		/** More sway, and more fans holding up a light. */
		moodSway: .45,
		moodLights: .22,
		/** A bigger goal: seconds more, and how strongly the cheer keeps rolling round the ground. */
		bigGoalSeconds: 3.5,
		bigGoalRoll: 1,
		/** How wide of the middle of the goal still counts. The posts are at 60. */
		closeWide: 135,
		/** How far from the line it can be stopped. */
		closeStop: 130,
		/** How much the stand behind that goal rises, and how much more in a tense match. */
		closeRise: .7,
		closeRiseMood: .3,
		/** Seconds until it has sunk back. */
		closeSeconds: 2.6,
		/** Seconds for the winners' colour to get all the way round. */
		winSpread: 1.5,
		/** The share of the other side's fans who stay in their seats, dark and still. */
		winStay: .16,
		/** Waves round the ground at once, and how many pass a seat each second. */
		winWaves: 5,
		winWaveSpeed: .75,
		/** How high fans jump, next to how far they normally lean, and how lit they are. */
		winJump: 1.9,
		winLight: .6,
		winLights: .4,
		/** How much darker the pitch gets. The players and the ball don't. */
		winDusk: .38
	};
	/** How long the end of a match is shown before the results, in seconds. */
	var WIN_SECONDS = 5;
	var DRAW_SECONDS = 3.5;
	var ROWS = 9 + CROWD.thirdLitRows + CROWD.thirdFadeRows;
	/** The same settings, for the shader. */
	var crowdDefines = `
const int SEATS = 284, ROWS = ${ROWS};
${Object.entries({
		ROW,
		WALK: WALKWAY,
		FIRST_END: FIRST_ROWS * ROW,
		SECOND_END: 9 * ROW,
		THIRD_LIT: CROWD.thirdLitRows * ROW,
		THIRD_FADE: CROWD.thirdFadeRows * ROW,
		THIRD_MOVE: CROWD.thirdMove,
		THIRD_STILL: CROWD.thirdStillRow * ROW,
		WINDOW_FADE: CROWD.windowFade,
		SWAY: CROWD.sway,
		SWAY_PACE: CROWD.swayPace,
		LEAN: CROWD.lean,
		LIGHTS: CROWD.lights,
		MOOD_SWAY: CROWD.moodSway,
		MOOD_JUMP: CROWD.moodJump,
		MOOD_LIGHTS: CROWD.moodLights,
		WIN_JUMP: CROWD.winJump,
		WIN_LIGHTS: CROWD.winLights,
		LIGHT_REST: CROWD.lightRest
	}).map(([name, value]) => `const float ${name} = ${value.toFixed(4)};`).join("\n")}
`;
	//#endregion
	//#region lib/match/Crowd.ts
	var HX$1 = 525;
	var COUNT = 284 * ROWS;
	/** A quarter of the way round the ground. */
	var QL = 922.9115;
	var clamp01$1 = (v) => Math.max(0, Math.min(1, v));
	var smooth = (v) => clamp01$1(v) ** 2 * (3 - 2 * clamp01$1(v));
	/** Where each column of seats meets the pitch, and how far round it is from the middle of the right-hand end. */
	var PLACES = Array.from({ length: 284 }, (_, i) => {
		const t = (i + .5) * SEAT_SPACING;
		const quarter = Math.floor(t / QL);
		const s = quarter % 2 ? QL - t % QL : t % QL;
		let x;
		let y;
		if (s < 238) {
			x = 605;
			y = s;
		} else if (s < 457.911) {
			const a = (s - 238) / 140;
			x = 465 + Math.cos(a) * 140;
			y = 238 + Math.sin(a) * 140;
		} else {
			x = 465 - (s - 457.911);
			y = 378;
		}
		return {
			x: quarter === 0 || quarter === 3 ? x : -x,
			y: quarter < 2 ? y : -y,
			round: Math.min(t, 4 * QL - t)
		};
	});
	/** How lively each row is. The third tier is calmer the further back it goes, then still. */
	var LIVELY = Array.from({ length: ROWS }, (_, r) => {
		const deep = r + .5 - 9;
		return deep < 0 ? 1 : CROWD.thirdMove * (1 - smooth(deep / CROWD.thirdStillRow));
	});
	var Crowd = class {
		/** For the texture: light, side (0 orange, 1 blue), how far leaning in, and joy. */
		bytes = new Uint8Array(COUNT * 4);
		alive = new Uint8Array(COUNT);
		next = new Uint8Array(COUNT);
		owner = new Uint8Array(COUNT);
		life = new Float32Array(COUNT);
		side = new Float32Array(COUNT);
		rise = new Float32Array(COUNT);
		joys = new Float32Array(COUNT);
		random = Float32Array.from({ length: COUNT }, Math.random);
		time = 0;
		clock = 0;
		/** Which way the front line between the sides leans, following the attack. */
		push = 0;
		/** A shot on its way in: which end, eased. */
		tense = 0;
		wave = -9;
		/** The match's mood, eased, and where it is heading. */
		mood = 0;
		moodGoal = 0;
		cheer = {
			on: false,
			t: 0,
			team: 0,
			size: 0
		};
		/** The last shot at a goal: which end, and how long ago. */
		shot = {
			end: 0,
			ago: 9
		};
		close = {
			end: 0,
			t: 99,
			rise: 0
		};
		/** The end of the match. No winner is a draw. */
		end = {
			on: false,
			t: 0,
			winner: null,
			byGoal: false,
			party: 0
		};
		constructor() {
			for (let i = 0; i < COUNT; i++) {
				this.alive[i] = Math.random() < .3 ? 1 : 0;
				const blue = PLACES[i % 284].x / 420 + (this.random[i] - .5) * 1.5 > 0;
				this.owner[i] = this.side[i] = blue ? 1 : 0;
				this.life[i] = this.random[i * 7 % COUNT] * .75;
			}
			const ball = {
				x: 0,
				y: 0,
				vx: 0,
				vy: 0
			};
			for (let i = 0; i < 120; i++) this.update(.05, ball, false);
		}
		/** How excited the match should make everyone, 0 to 1. */
		set excitement(value) {
			this.moodGoal = value;
		}
		/** For the shader: the mood, and how far the end-of-match party has got. */
		get feeling() {
			return [this.mood, this.end.party];
		}
		goal(team, size) {
			if (this.end.on) return;
			Object.assign(this.cheer, {
				on: true,
				t: 0,
				team,
				size
			});
			this.close.t = 99;
			this.shot.ago = 9;
		}
		finish(winner, byGoal) {
			if (this.end.on) return;
			Object.assign(this.end, {
				on: true,
				t: 0,
				winner,
				byGoal
			});
		}
		update(dt, ball, playing) {
			const { cheer, random, close: near } = this;
			this.time += dt;
			if (this.end.on) {
				this.celebrate(dt, false);
				return;
			}
			this.mood += (this.moodGoal - this.mood) * (1 - Math.exp(-dt * 2 / CROWD.moodSeconds));
			const { mood } = this;
			this.watchShots(dt, ball, playing);
			if ((this.clock += dt) > CROWD.generation - CROWD.moodGeneration * mood) {
				this.clock = 0;
				this.generation(ball);
			}
			this.push += ((playing ? -ball.x / HX$1 : 0) * .62 - this.push) * (1 - Math.exp(-dt * .35));
			if (cheer.on && (cheer.t += dt) > CROWD.goalSeconds + CROWD.bigGoalSeconds * cheer.size) cheer.on = false;
			const end = Math.sign(ball.vx) * HX$1;
			const shot = playing && Math.abs(ball.vx) > CROWD.shotSpeed && Math.abs(end - ball.x) < CROWD.shotRange && Math.abs(ball.y + ball.vy * (end - ball.x) / ball.vx) < 130;
			this.tense += ((shot ? Math.sign(ball.vx) : 0) - this.tense) * (1 - Math.exp(-dt * (shot ? 5 : 1.1)));
			this.wave += dt;
			if (this.wave > 8 && !cheer.on && !shot && Math.random() < dt * CROWD.waveChance * (1 + mood)) this.wave = 0;
			if (cheer.on) this.wave = 9;
			const up = 1 - Math.exp(-dt * CROWD.lightUp);
			const down = 1 - Math.exp(-dt * CROWD.goDark);
			const turn = 1 - Math.exp(-dt * 2.4);
			near.t += dt;
			const gasped = near.rise * clamp01$1(near.t * 3) * smooth(1 - (near.t - .6) / (CROWD.closeSeconds - .6));
			const goalSeconds = CROWD.goalSeconds + CROWD.bigGoalSeconds * cheer.size;
			for (let c = 0; c < 284; c++) {
				const place = PLACES[c];
				const close = Math.exp(-((this.gap(c, ball) / CROWD.ballReach) ** 2));
				const behind = clamp01$1((Math.abs(place.x) - 380) / 180);
				const gasp = Math.max(0, this.tense * Math.sign(place.x), near.end * place.x > 0 ? gasped : 0) * behind;
				let passing = 0;
				if (this.wave < 8) {
					const away = this.wave / 7.5 * 4 * QL - (c + .5) * SEAT_SPACING;
					passing = Math.exp(-((away / 120) ** 2)) * Math.min(1, this.wave * 2) * Math.min(1, (8 - this.wave) * 2);
				}
				let joy = 0;
				let roll = 0;
				if (cheer.on) {
					const far = cheer.team === 0 ? place.round : 2 * QL - place.round;
					joy = clamp01$1((cheer.t - far / 1150) * 2.2) * clamp01$1((goalSeconds - 1.3 - cheer.t) / 2.2);
					const beat = .5 + .5 * Math.cos((far - cheer.t * 620) / (2 * QL) * Math.PI * 4);
					roll = joy * cheer.size * CROWD.bigGoalRoll * beat * beat;
				}
				for (let r = 0; r < ROWS; r++) {
					const lively = LIVELY[r];
					if (lively <= 0) break;
					const k = r * 284 + c;
					const bob = .5 + .5 * Math.sin(this.time * 3.6 + random[k] * 6.3 + c * .12);
					const up_ = mood * clamp01$1((CROWD.moodUp * mood - random[k * 5 % COUNT]) * 8 + 1);
					const want = Math.max(this.alive[k] * (.72 + .28 * close), joy * (CROWD.goalLight + .48 * bob), passing * (CROWD.waveLight + .3 * bob), gasp * (CROWD.shotLight + .4 * bob), close * CROWD.ballLight * bob, up_ * (CROWD.moodLight + .25 * bob), roll);
					const lean = Math.max(this.alive[k] * (.5 + .5 * close), .08 + close * CROWD.ballLean * bob, joy * (.45 + .55 * bob), passing * .85, gasp * (.55 + .45 * bob), up_ * CROWD.moodLean * bob, roll);
					this.joys[k] += (joy - this.joys[k]) * up * lively;
					this.life[k] += (want - this.life[k]) * (want > this.life[k] ? up : down) * lively;
					this.rise[k] += (lean * lively - this.rise[k]) * (lean > this.rise[k] ? up : down);
					const turned = joy > .25 && cheer.t < CROWD.goalColour + CROWD.goalColourBack * random[k * 13 % COUNT];
					this.side[k] += ((turned ? cheer.team : this.owner[k]) - this.side[k]) * turn * lively;
				}
			}
			this.write();
		}
		/** Remembers shots at a goal, and notices when one comes to nothing close to the line. */
		watchShots(dt, ball, playing) {
			const { shot, close } = this;
			shot.ago += dt;
			if (!playing) {
				shot.ago = 9;
				return;
			}
			const end = Math.sign(ball.vx);
			const left = end * HX$1 - ball.x;
			const wide = Math.abs(ball.y + ball.vy * left / (ball.vx || 1));
			if (Math.abs(ball.vx) > CROWD.shotSpeed && wide < CROWD.closeWide && Math.abs(left) < CROWD.shotRange) {
				shot.end = end;
				shot.ago = 0;
			} else if (shot.ago < .3 && Math.abs(ball.y) < CROWD.closeWide && shot.end * ball.x > HX$1 - CROWD.closeStop && shot.end * ball.vx < CROWD.shotSpeed / 2) {
				shot.ago = 9;
				close.end = shot.end;
				close.t = 0;
				close.rise = CROWD.closeRise + CROWD.closeRiseMood * this.mood;
			}
		}
		/** The end of the match. Still is for reduced motion: only the colours change, once. */
		celebrate(dt, still) {
			const { end, owner, random } = this;
			if (!end.on) return;
			end.t += dt;
			const { winner, byGoal, t } = end;
			end.party = still ? 0 : smooth(t / 1.5) * (winner === null ? .35 : 1);
			const turn = 1 - Math.exp(-dt * 3.5);
			for (let c = 0; c < 284; c++) {
				const far = (winner === 0 ? PLACES[c].round : 2 * QL - PLACES[c].round) / (2 * QL);
				const angle = (c + .5) / 284 * CROWD.winWaves - t * CROWD.winWaveSpeed;
				const beat = .5 + .5 * Math.sin(angle * Math.PI * 2);
				for (let r = 0; r < ROWS; r++) {
					const k = r * 284 + c;
					const lively = still ? 0 : LIVELY[r];
					const change = Math.max(still ? 1 : .35, lively);
					const here = smooth((t - (still ? 0 : (byGoal ? far : random[k]) * CROWD.winSpread)) / .7);
					const lost = winner !== null && owner[k] !== winner;
					const stays = lost && random[k * 11 % COUNT] < CROWD.winStay;
					const bob = still ? .5 : beat ** 1.5 * (.75 + .25 * random[k]);
					const joining = stays ? 0 : here * (winner === null ? .6 : 1);
					const want = Math.max(joining * (CROWD.winLight + .35 * bob), lost ? .04 : .35);
					const lean = joining * bob * lively;
					this.joys[k] += (joining - this.joys[k]) * turn * change;
					this.life[k] += (want - this.life[k]) * turn * change;
					this.rise[k] += (lean - this.rise[k]) * (1 - Math.exp(-dt * 9));
					const side = winner === null || stays || here < .3 ? owner[k] : winner;
					this.side[k] += (side - this.side[k]) * turn * change;
				}
			}
			this.write();
		}
		gap(c, ball) {
			return Math.hypot(PLACES[c].x - ball.x, PLACES[c].y - ball.y);
		}
		generation(ball) {
			const { alive, next, owner, random } = this;
			const near = Math.max(0, 1 - (HX$1 - Math.abs(ball.x)) / 260);
			for (let r = 0; r < ROWS; r++) for (let c = 0; c < 284; c++) {
				let n = 0;
				let blue = 0;
				for (let y = -1; y <= 1; y++) {
					const row = r + y;
					if (row < 0 || row >= ROWS) continue;
					for (let x = -1; x <= 1; x++) {
						if (!x && !y) continue;
						const k = row * 284 + (c + x + 284) % 284;
						if (alive[k]) {
							n++;
							blue += owner[k];
						}
					}
				}
				const k = r * 284 + c;
				next[k] = n === 3 || n === 2 && alive[k] ? 1 : 0;
				if (next[k] && !alive[k]) owner[k] = blue >= 2 ? 1 : 0;
				if (Math.random() < .16) owner[k] = PLACES[c].x / 620 + this.push + (random[k] - .5) * .34 > 0 ? 1 : 0;
			}
			this.alive = next;
			this.next = alive;
			const starts = CROWD.starts + near * CROWD.startsNearGoal + this.mood * CROWD.moodStarts;
			for (let j = 0; j < starts; j++) {
				let c = Math.floor(Math.random() * 284);
				if (Math.random() < .35 + near * .3) for (let q = 0; q < 6; q++) {
					const d = Math.floor(Math.random() * 284);
					if (this.gap(d, ball) < this.gap(c, ball)) c = d;
				}
				const r = Math.floor(Math.random() ** 1.5 * (ROWS - 3));
				for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) if (Math.random() < .5) this.alive[(r + y) * 284 + (c + x) % 284] = 1;
			}
		}
		write() {
			const { bytes, life, side, rise, joys } = this;
			for (let i = 0; i < COUNT; i++) {
				bytes[i * 4] = life[i] * 255;
				bytes[i * 4 + 1] = side[i] * 255;
				bytes[i * 4 + 2] = rise[i] * 255;
				bytes[i * 4 + 3] = joys[i] * 255;
			}
		}
	};
	//#endregion
	//#region lib/match/crowdMood.ts
	var MOOD = {
		level: 1,
		oneGoalLead: .85,
		twoGoalLead: .35,
		perGoal: .1,
		goalsCounted: 5,
		lastMinutes: .4,
		matchPoint: .25,
		equaliser: .85,
		takesLead: .7,
		/** Still behind, but only by one. */
		closesIn: .55,
		twoAhead: .35,
		/** Any other goal. */
		ordinary: .15,
		lateGoal: .25,
		bringsMatchPoint: .15,
		lateGoalThatExtendsLead: 0,
		/** When the last minutes start: this many seconds, or this share of a short match. */
		lateSeconds: 90,
		lateShare: .35
	};
	var clamp01 = (v) => Math.max(0, Math.min(1, v));
	/** 0 until the last minutes, then up to 1 at the end. */
	function lateness(match) {
		const last = Math.min(MOOD.lateSeconds, match.durationSeconds * MOOD.lateShare);
		return clamp01(1 - match.remainingSeconds / last);
	}
	/** The mood between goals. */
	function matchMood(match) {
		const { left, right } = match.score;
		const close = [
			MOOD.level,
			MOOD.oneGoalLead,
			MOOD.twoGoalLead
		][Math.abs(left - right)] ?? 0;
		const matchPoint = match.goalLimit > 1 && Math.max(left, right) >= match.goalLimit - 1;
		return clamp01(close * (MOOD.perGoal * Math.min(MOOD.goalsCounted, left + right) + MOOD.lastMinutes * lateness(match) + (matchPoint ? MOOD.matchPoint : 0)));
	}
	/** How big a goal was. The score already includes it. */
	function goalSize(team, match) {
		const { left, right } = match.score;
		const own = team === "RED" ? left : right;
		const lead = team === "RED" ? left - right : right - left;
		const base = lead === 0 ? MOOD.equaliser : lead === 1 ? MOOD.takesLead : lead === -1 ? MOOD.closesIn : lead === 2 ? MOOD.twoAhead : MOOD.ordinary;
		const late = lateness(match) * (lead > 1 ? MOOD.lateGoalThatExtendsLead : MOOD.lateGoal);
		const matchPoint = own === match.goalLimit - 1 && lead <= 2 ? MOOD.bringsMatchPoint : 0;
		return clamp01(base + late + matchPoint);
	}
	//#endregion
	//#region lib/match/shaders/bake.glsl?raw
	var bake_default = "#version 300 es\n// Draws the pitch markings and their glow into a texture, once. Every floor shares it.\nprecision highp float;\nin vec2 uv;\nout vec4 A;                        // light strip, near glow, wide glow\nconst vec2 H = vec2(525., 340.);\nvec3 lit;\n\nvoid strip(float d, float w) {\n  w *= .82;\n  lit.x = max(lit.x, smoothstep(w + .7, w - .7, d));\n  lit.y += w * exp(-d / 5.5) * .11; lit.z += w * exp(-d / 26.) * .022;\n}\nfloat box(vec2 p, vec2 c, vec2 h) { vec2 q = abs(p - c) - h; return abs(length(max(q, 0.)) + min(max(q.x, q.y), 0.)); }\nfloat seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }\n\n// Every marking of a real pitch, as a distance and a width.\nvoid marks(vec2 p) {\n  vec2 q = abs(p);\n  float touch = box(p, vec2(0), H);\n  if (q.y < 60. ) touch = min(length(q - vec2(H.x, 60.)), abs(q.y - H.y));\n  float goal = min(seg(q, vec2(525, 60), vec2(575, 60)), seg(q, vec2(575, 60), vec2(575, 0)));\n  float mouth = seg(q, vec2(525, 0), vec2(525, 60));\n  float mid = seg(q, vec2(0, 91.5), vec2(0, 340));\n  float inner = seg(q, vec2(0, 0), vec2(0, 91.5));\n  float ring = abs(length(p) - 91.5);\n  float area = min(seg(q, vec2(360, 0), vec2(360, 201.6)), seg(q, vec2(360, 201.6), vec2(525, 201.6)));\n  float six = min(seg(q, vec2(470, 0), vec2(470, 91.6)), seg(q, vec2(470, 91.6), vec2(525, 91.6)));\n  vec2 s = q - vec2(415, 0);\n  float r = length(s), arc = q.x < 360. ? abs(r - 91.5) : 1e3;\n  float bow = smoothstep(.60, 1., -s.x / max(r, 1.));       // 1 at the middle of the D, 0 at its tips\n  float spot = length(s), kick = length(p);\n  vec2 k = H - q; float corner = (k.x > 0. && k.y > 0.) ? abs(length(k) - 14.) : 1e3;\n  float wT = 2.6, wM = 1.3, wR = 3.6, wA = 1.5, wS = 1.1, wB = mix(1., 3.2, bow);\n  strip(touch, wT); strip(goal, 2.); strip(mouth, 1.2); strip(mid, wM); strip(inner, 1.);\n  strip(ring, wR); strip(area, wA); strip(six, wS); strip(arc, wB); strip(corner, 1.2);\n  strip(max(spot - 2.5, 0.), 1.2); strip(max(kick - 4., 0.), 1.4);\n}\nvoid main() {\n  lit = vec3(0); marks((uv * 2. - 1.) * vec2(640, 426.667));\n  A = vec4(lit.x, sqrt(clamp(lit.yz, 0., 1.)), 1);\n}\n";
	//#endregion
	//#region lib/match/shaders/crowd.glsl?raw
	var crowd_default = "// ---- The stands. Rows follow a rounded bowl; a seat is found by how far round (t) and how far back (row) it is.\n// The names in capitals that aren't here come from crowdSettings.ts.\nuniform vec2 uMood;           // how excited the crowd is, and how far the end-of-match party has got. Both 0 to 1.\nconst vec2 BOWL = vec2(465, 238); const float BR0 = 140., QL = 922.9115, SP = 12.99875;   // corner centre, corner radius, quarter of the way round, seat spacing\n// Two sides, orange and cyan. About one fan in six wears something else from the Tron palette, kept close in brightness.\nvec3 seatColour(float who, vec2 seat, float joy) {\n  float a = hash(seat + 3.7), b = hash(seat + 51.3);\n  vec3 c = mix(vec3(1., .42, .09), vec3(.10, .66, .84), who);\n  vec3 other = b < .36 ? vec3(.60, .72, .78) : b < .64 ? vec3(.82, .62, .16) : b < .86 ? vec3(.16, .38, .86) : vec3(.86, .28, .12);   // white, amber, blue, deep orange\n  c = mix(c, other, step(a, .17) * .78 * (1. - .7 * joy));\n  return c * (.84 + .32 * hash(seat + 19.1));                                  // nobody is exactly as bright as their neighbour\n}\n// The third tier's light, by how deep into it a seat is. It also ends softly where the window cuts it off.\nfloat thirdLight(float deep, vec2 p) {\n  vec2 room = uMid / uZoom - abs(p);\n  return (1. - smoothstep(THIRD_LIT, THIRD_LIT + THIRD_FADE, deep)) * smoothstep(0., WINDOW_FADE, min(room.x, room.y));\n}\nvec3 stands(vec2 p) {\n  vec2 q = abs(p), e = q - BOWL; bool corner = e.x > 0. && e.y > 0.;\n  float d = (corner ? length(e) : max(e.x, e.y)) - BR0;\n  if (d < -14.) return vec3(0);\n  float s = corner ? BOWL.y + BR0 * atan(e.y, e.x) : e.x > e.y ? q.y : BOWL.y + BR0 * 1.5707963 + BOWL.x - q.x;\n  float t = p.y > 0. ? (p.x > 0. ? s : 2. * QL - s) : (p.x > 0. ? 4. * QL - s : 2. * QL + s);\n  float third = d - 7. - 2. * WALK - SECOND_END;                                                 // how far into the third tier this is\n  vec3 c = vec3(.0065, .0082, .0094) * exp(-max(d, 0.) / 520.) * (third > 0. ? thirdLight(third, p) : 1.);\n  // the wall round the pitch, with one thin line of light on top\n  c += vec3(.012, .016, .018) * smoothstep(-9., -7., d) * smoothstep(1., -1., d);\n  c = mix(c, mix(uGlow, uEdge, .5) * .30, smoothstep(1.1 + unit * .6, .3, abs(d + 8.)));\n  c += uGlow * .020 * exp(-abs(d + 8.) / 9.);\n  float back = d - 7., tier = step(FIRST_END, back); back -= tier * WALK;\n  if (back < 0. || (tier > .5 && back < FIRST_END)) return c;\n  float upper = step(SECOND_END, back); back -= upper * WALK; if (upper > .5 && back < SECOND_END) return c;   // walkways between the three tiers\n  float col = floor(t / SP), qi = floor(s / SP), aisle = step(abs(qi - 18.) * abs(qi - 35.) * abs(qi - 53.), .1);\n  float row = floor(back / ROW), v = back - (row + .5) * ROW;\n  float k = corner ? (BR0 + 7. + (tier + upper) * WALK + (row + .5) * ROW) / BR0 : 1., many = max(1., floor(k + .45));   // far corner rows are longer, so they get more seats\n  float u = (fract(t / SP * many) - .5) * SP * k / many, aa = unit * .7;\n  int r = int(row); if (r >= ROWS) return c;\n  float deep = (row + .5) * ROW - SECOND_END, dim = upper > .5 ? thirdLight(deep, p) : 1.;\n  float move = upper > .5 ? THIRD_MOVE * (1. - smoothstep(0., THIRD_STILL, deep)) : 1.;          // the third tier is calmer, and quite still before its light is gone\n  vec4 cell = texelFetch(uCrowd, ivec2(int(col) % SEATS, r), 0);               // life, side, rise, joy\n  float life = cell.x, fade = exp(-max(d - 80., 0.) / 430.) * (1. - .08 * tier) * dim;\n  vec2 seatId = vec2(floor(t / SP * many) + 400. * many, row); vec3 who = seatColour(cell.y, seatId, cell.w);\n  float own = hash(seatId), pace = (1.1 + 1.7 * hash(seatId + 8.8)) * SWAY_PACE, busy = .35 + .65 * max(cell.z, cell.w);\n  vec2 sway = vec2(sin(uTime * pace + own * 6.28), cos(uTime * pace * .8 + own * 17.)) * SWAY * (1. + MOOD_SWAY * uMood.x) * busy * move;             // everyone shifts about in their own time\n  life *= 1. - .10 * move * (.5 - .5 * sin(uTime * pace * 1.3 + own * 40.)) * 2.;\n  float spark = max(0., sin(uTime * .55 + own * 91.) - LIGHT_REST) / (1. - LIGHT_REST) * clamp((hash(seatId + 77.) - 1. + LIGHTS + MOOD_LIGHTS * uMood.x + WIN_LIGHTS * uMood.y) * 20., 0., 1.) * (1. - tier * .3) * move;   // now and then someone holds up a light, slowly\n  if (aisle > .5) return c + vec3(.016, .020, .022) * fade * step(.5, fract(back / 6.5));   // steps between the blocks\n  // Territory: square pixels that change sides.\n  float h = 4.6, l = max(abs(u - sway.x * .7), abs(v + LEAN * mix(1., WIN_JUMP, max(uMood.y, MOOD_JUMP * uMood.x)) * cell.z - sway.y * .7));\n  float seat = smoothstep(h + aa, h - aa, l);\n  c += (vec3(.012, .014, .016) + who * (.095 + .33 * life) + vec3(.7, .85, .9) * spark * .25) * seat * fade;\n  return c;\n}\n";
	//#endregion
	//#region lib/match/shaders/floor.glsl?raw
	var floor_default = "// The floor's surface alone; lines, players and ball come after.\n//   bd, bl: direction and distance to the ball      gl: how much light the lines throw here\nvec3 glass(vec2 p, vec2 bd, float bl, float gl) {\n  vec2 size = vec2(75, 85), q = p + vec2(0, 0), id = floor(q / size), f = (fract(q / size) - .5) * size;\n  float tone = hash(id + 7.), e = min(size.x * .5 - abs(f.x), size.y * .5 - abs(f.y));\n  vec3 c = vec3(.030, .038, .042) * (.82 + .36 * tone) + vec3(.010, .013, .015) * dot(f / size, vec2(-.6, .9));   // each slab catches the room a little differently\n  c *= .94 + .12 * noise(p * .8);\n  // Grip dots, printed on the glass. They pick up light from the lines, the ball and the players under them.\n  const float G = 7.5; vec2 d = (fract(p / G) - .5) * G; float dot_ = smoothstep(1.35 + unit, 1.35 - unit, length(d)) * smoothstep(3.2, 1.2, unit);\n  float near = exp(-bl * bl / 4200.);\n  vec3 k = vec3(.018, .024, .027) + uGlow * gl * 1.1 + COOL * near * .13;\n  for (int i = 0; i < 6; i++) { float m = length(p - uMen[i].xy); k += team(uMen[i].z) * .30 * exp(-m * m / 1500.); }\n  c += k * dot_;\n  c *= 1. - .75 * smoothstep(1.1 + unit * .5, .3, e); c += vec3(.030, .038, .042) * smoothstep(1. + unit, 0., abs(e - 2.2)) * .55;\n  return c;\n}\n\n";
	//#endregion
	//#region lib/match/shaders/head.glsl?raw
	var head_default = "#version 300 es\nprecision highp float;\nuniform sampler2D uA, uTrail, uCrowd;\nuniform vec2 uMid;            // centre of the canvas, in pixels\nuniform float uZoom, uTime;\nuniform vec3 uGlow, uEdge;    // colour of the markings, colour of the boundary\nuniform vec4 uMen[6];         // x, y, team (0 orange, 1 blue), 1 when it is yours\nuniform vec2 uFace[6];\nuniform vec3 uBall;\nuniform mat3 uSpin;\nuniform vec4 uWave;           // x of the goal, radius, strength, team\nout vec4 o;\nconst vec3 ORANGE = vec3(1., .36, .04), BLUE = vec3(.08, .34, 1.), COOL = vec3(.80, .95, 1.);\nconst float BR = 10., PI = 3.14159265;\nfloat unit;                   // pitch units per pixel\nvec3 team(float t) { return t < .5 ? ORANGE : BLUE; }\nfloat hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }\nfloat noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }\n\n";
	//#endregion
	//#region lib/match/shaders/main.glsl?raw
	var main_default = "// A net of thin cords that bulges where the ball sits in it.\nvec3 net(vec2 p) {\n  float s = sign(p.x); vec2 q = vec2(abs(p.x) - 525., p.y);\n  if (q.x < 0. || q.x > 50. || abs(q.y) > 60.) return vec3(0);\n  vec2 b = p - uBall.xy; float in_ = smoothstep(530., 545., abs(uBall.x)); q += b * vec2(s, 1.) * -.35 * in_ * exp(-dot(b, b) / 420.);\n  vec2 g = abs(fract(q / 7.) - .5) * 7.; float cord = smoothstep(.55 + unit * .6, .1, 3.5 - max(g.x, g.y)) * smoothstep(3.4, 1.4, unit);\n  float hit = uWave.z * step(.5, abs(sign(uWave.x) - s) < .5 ? 1. : 0.);\n  vec3 k = mix(team(step(0., p.x)), team(uWave.w), clamp(hit * 2., 0., 1.));\n  return (vec3(.10, .12, .13) + k * .16) * cord * (.55 + .45 * q.x / 50.) + k * (.018 + .10 * hit);\n}\n\nconst float ICO = .5257, ICP = .8507;\nvec3 football(vec3 n) {\n  vec3 m = abs(uSpin * n);\n  float d = max(max(m.y * ICP + m.x * ICO, m.z * ICP + m.y * ICO), m.x * ICP + m.z * ICO);\n  return mix(vec3(1.), vec3(.05, .07, .08), smoothstep(.922, .942, d));\n}\nuniform float uDusk;\nvoid main() {\n  vec2 p = (gl_FragCoord.xy - uMid) / uZoom, uv = p / vec2(1280, 853.333) + .5; unit = 1. / uZoom;\n  vec4 a = texture(uA, uv) * step(abs(p.x), 640.) * step(abs(p.y), 426.); vec3 tr = texture(uTrail, uv).rgb * step(abs(p.x), 640.) * step(abs(p.y), 426.);\n  float near = a.y * a.y, wide = a.z * a.z, on = smoothstep(unit, -unit, max(abs(p.x) - 525., abs(p.y) - 340.));\n  vec2 bd = uBall.xy - p; float bl = length(bd);\n  // line colour: boundary, markings, or a team's colour round its goal\n  float edge = smoothstep(14., 5., min(abs(abs(p.x) - 525.), abs(abs(p.y) - 340.)));\n  float gw = exp(-length(max(abs(vec2(abs(p.x) - 550., p.y)) - vec2(25., 60.), 0.)) / 14.);\n  vec3 L = mix(uGlow, uEdge, edge); L = mix(L, team(step(0., p.x)), smoothstep(.15, .6, gw) * smoothstep(519., 529., abs(p.x)));\n  float w = uWave.z * exp(-pow((length(p - vec2(uWave.x, 0)) - uWave.y) / 90., 2.));   // a goal: one slow wave in the scorers' colour\n  L = mix(L, team(uWave.w), clamp(w * 1.3, 0., 1.));\n\n  vec3 c = glass(p, bd, bl, near + wide);\n  c *= on; c += (1. - on) * (vec3(.0090, .0115, .0125) * smoothstep(620., 560., abs(p.x)) * smoothstep(392., 372., abs(p.y)) + stands(p)); c += net(p);\n  c += L * (near * .62 + wide * 1.1);                              // radiance\n  c += COOL * on * .020 * exp(-bl * bl / 5200.);\n  c += ((ORANGE * tr.g + BLUE * 1.3 * tr.b) * .045 + COOL * tr.r * tr.r * .085) * on;      // trails, kept faint\n  c = mix(c, mix(L, vec3(1), .16) * 1.02, a.x);\n\n  c *= 1. - uDusk * smoothstep(20., 0., max(abs(p.x) - 580., abs(p.y) - 350.));           // the match is over\n  for (int i = 0; i < 6; i++) {                                                          // players\n    vec4 m = uMen[i]; vec2 h = p - m.xy; float r = length(h); if (r > 70.) continue;\n    vec3 t = team(m.z); const float R = 15.; float s = smoothstep(R + unit * .7, R - unit * .7, r), out_ = max(r - R, 0.);\n    c *= 1. - .6 * exp(-max(length(h - vec2(1.5, -2.5)) - R, 0.) / 4.);\n    c += t * (.17 * exp(-out_ / 7.) + .035 * exp(-out_ / 24.)) * (1. - s);\n    float ang = atan(h.y, h.x), brushed = pow(.5 + .5 * cos(2. * ang - 1.5), 5.);\n    vec3 k = vec3(.016, .019, .021) + vec3(.050, .058, .062) * brushed * smoothstep(8.6, 7.4, r) * smoothstep(1., 4., r);     // machined hub\n    k *= 1. - .6 * smoothstep(1.2, .2, abs(r - 8.6)); k += t * .16 * exp(-abs(r - 11.4) / 2.2);\n    k += vec3(.10, .11, .12) * smoothstep(1.3, .1, abs(r - 14.4)) * (.4 + .6 * max(dot(h / max(r, 1.), vec2(-.55, .83)), 0.));   // rim catches the light\n    k = mix(k, mix(t, vec3(1), .14) * 1.55, smoothstep(unit * .8, -unit * .8, abs(r - 11.4) - 1.9));\n    float along = dot(h, uFace[i]), across = abs(dot(h, vec2(-uFace[i].y, uFace[i].x)));                                       // direction mark\n    k = mix(k, mix(t, vec3(1), .35) * 1.5, smoothstep(unit * .8, -unit * .8, across - 1.25) * step(2.5, along) * step(along, 10.5));\n    if (m.w > .5) k = mix(k, vec3(1.4), smoothstep(unit * .8, -unit * .8, r - 3.6));\n    c = mix(c, k, s);\n    if (m.w > .5) c = mix(c, vec3(.95), smoothstep(unit, 0., abs(r - 20.5) - .7));\n  }\n  c *= 1. - .55 * smoothstep(17., 8., length(bd - vec2(-2, 3)));                         // ball\n  c += COOL * (.20 * exp(-max(bl - BR, 0.) / 5.) + .045 * exp(-max(bl - BR, 0.) / 20.));\n  float s = smoothstep(BR + unit * .7, BR - unit * .7, bl);\n  if (s > 0.) { vec2 h = -bd / BR; vec3 n = vec3(h, sqrt(max(1. - dot(h, h), 0.))); c = mix(c, football(n) * (.95 + .75 * max(dot(n, normalize(vec3(-.4, .5, .8))), 0.)), s); }\n  c = pow(1. - exp(-c * 1.55), vec3(.88));\n  o = vec4(c + (hash(gl_FragCoord.xy + fract(uTime)) - .5) / 200., 1);\n}\n";
	//#endregion
	//#region lib/match/sizes.ts
	/**
	* The sizes and the data that the match scene expects. Written for this library, so that
	* the scene builds without the rest of the game. Ten units are one metre.
	*/
	var Pitch = {
		WIDTH: 1050,
		HEIGHT: 680,
		/** Space round the pitch. Positions are measured from its top left corner, with y down. */
		MARGIN_X: 120,
		MARGIN_Y: 80,
		GOAL_OPENING: 120,
		GOAL_DEPTH: 50
	};
	/** Speeds are in units a second, and slowing in units a second squared. */
	var BALL = {
		RADIUS: 10,
		SLOWING: 60
	};
	var PLAYER = {
		RADIUS: 15,
		SLOWING: 1200
	};
	var TEAM_NAMES = {
		RED: "Orange",
		BLUE: "Blue"
	};
	//#endregion
	//#region lib/match/MatchScene.ts
	var HX = Pitch.WIDTH / 2;
	var HY = Pitch.HEIGHT / 2;
	var MIDDLE_X = Pitch.MARGIN_X + HX;
	var MIDDLE_Y = Pitch.MARGIN_Y + HY;
	/** The shader always draws six players. Spare ones wait far away. */
	var MEN = 6;
	var FAR_AWAY = 1e5;
	/**
	* The longest a player or the ball carries on at its last speed without news, in seconds.
	* Snapshots really come 50 to 67 ms apart. Any less than that and everyone stops for a moment before each one.
	*/
	var CARRY_ON = .08;
	/** How quickly a wrong guess is put right. */
	var SETTLE = .05;
	/** Further than this in one go isn't running: it is a kick-off, or a gap in the connection. */
	var JUMP = 60;
	/** How much of the ground is in view at least, in pitch units. */
	var VIEW_WIDTH = 1560;
	var VIEW_HEIGHT = 980;
	/** Without its graphics for this long, in seconds, the scene says it isn't ok. */
	var LOST_FOR = 1;
	var TRAIL_WIDTH = 320;
	var TRAIL_HEIGHT = 213;
	var CYAN = [
		.1,
		.8,
		1
	];
	var WHITE = [
		.66,
		.82,
		.88
	];
	var VERTEX = "#version 300 es\nout vec2 uv;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);uv=p*.5+.5;gl_Position=vec4(p,0,1);}";
	var FRAME = head_default + floor_default + crowdDefines + crowd_default + main_default;
	function multiply(a, b) {
		const r = [];
		for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]);
		return r;
	}
	var MatchScene = class {
		canvas = document.createElement("canvas");
		gl;
		still = window.matchMedia("(prefers-reduced-motion: reduce)");
		graphics = null;
		broken = false;
		lostSince = 0;
		crowd = new Crowd();
		men = /* @__PURE__ */ new Map();
		ball = {
			x: 0,
			y: 0,
			vx: 0,
			vy: 0,
			slowing: BALL.SLOWING,
			at: {
				x: 0,
				y: 0
			},
			off: {
				x: 0,
				y: 0
			}
		};
		snapshot = null;
		/** How old the snapshot is, and how long ago it arrived, in seconds. */
		age = 0;
		sinceNews = 0;
		/** This computer's clock less the server's, in milliseconds, including the quickest trip here. */
		clockGap = Infinity;
		time = 0;
		/** The ball's rotation, as the shader wants it: from the world to the ball. */
		spin = [
			1,
			0,
			0,
			0,
			1,
			0,
			0,
			0,
			1
		];
		/** How dark the pitch is, once the match is over. */
		dusk = 0;
		finished = false;
		wave = {
			x: 0,
			r: 0,
			s: 0,
			team: 0
		};
		trail = new Float32Array(TRAIL_WIDTH * TRAIL_HEIGHT * 3);
		trailBytes = new Uint8Array(TRAIL_WIDTH * TRAIL_HEIGHT * 4);
		menData = new Float32Array(MEN * 4);
		faceData = new Float32Array(MEN * 2);
		/** The share of the full resolution that is drawn. It drops on slow graphics. */
		quality = 1;
		lastFrame = 0;
		slow = 0;
		/** Seconds since the start. The first frames are always slow. */
		running = 0;
		constructor(viewport) {
			this.canvas.className = "tbg-match-scene";
			this.canvas.setAttribute("role", "img");
			this.canvas.setAttribute("aria-label", "The football pitch, from above");
			this.gl = this.canvas.getContext("webgl2", {
				antialias: false,
				alpha: false,
				powerPreference: "high-performance"
			});
			this.setup();
			if (!this.ok) {
				this.free();
				return;
			}
			this.canvas.addEventListener("webglcontextlost", this.onLost);
			this.canvas.addEventListener("webglcontextrestored", this.onRestored);
			viewport.appendChild(this.canvas);
		}
		get ok() {
			if (this.lostSince && performance.now() - this.lostSince > LOST_FOR * 1e3) return false;
			return this.gl !== null && !this.broken;
		}
		/** Hidden while something else draws the match. */
		set hidden(value) {
			this.canvas.hidden = value;
		}
		/** The score has to be in the snapshot already. */
		goal(team, snapshot) {
			if (this.still.matches) return;
			const scorers = team === "RED" ? 0 : 1;
			this.crowd.goal(scorers, goalSize(team, snapshot));
			Object.assign(this.wave, {
				x: scorers ? -HX : HX,
				r: 0,
				s: 1,
				team: scorers
			});
		}
		finish(winner, byGoal) {
			this.finished = true;
			this.crowd.finish(winner === null ? null : winner === "RED" ? 0 : 1, byGoal);
		}
		update(dt, snapshot, playerId) {
			this.watchSpeed();
			const step = Math.min(dt, .1);
			const still = this.still.matches;
			const from = {
				x: this.ball.x,
				y: this.ball.y
			};
			this.age += step;
			this.sinceNews += step;
			this.move();
			if (snapshot && snapshot !== this.snapshot) {
				this.take(snapshot);
				this.sinceNews = step;
				this.move();
			}
			const playing = this.playing;
			for (const man of this.men.values()) this.turn(man, step);
			this.roll(this.ball.x - from.x, this.ball.y - from.y);
			if (still) {
				this.wave.s = 0;
				this.trail.fill(0);
				this.crowd.celebrate(step, true);
			} else {
				this.time += step;
				this.wave.r += 420 * step;
				this.wave.s = Math.max(0, this.wave.s - step * .4);
				this.leave(step, from);
				this.crowd.update(step, this.ball, playing);
			}
			if (this.finished) this.dusk += (CROWD.winDusk - this.dusk) * (1 - Math.exp(-step * 2));
			this.draw(playerId);
		}
		destroy() {
			this.canvas.removeEventListener("webglcontextlost", this.onLost);
			this.canvas.removeEventListener("webglcontextrestored", this.onRestored);
			this.canvas.remove();
			this.free();
			this.men.clear();
			this.snapshot = null;
		}
		get playing() {
			return this.snapshot?.phase === "PLAYING";
		}
		take(snapshot) {
			const first = this.snapshot === null;
			this.snapshot = snapshot;
			this.age = 0;
			if (snapshot.serverTimeMs !== void 0) {
				const gap = performance.now() - snapshot.serverTimeMs;
				this.clockGap = Math.min(gap, this.clockGap + .2);
				this.age = (gap - this.clockGap) / 1e3;
			}
			this.crowd.excitement = matchMood(snapshot);
			let jumped = this.arrive(this.ball, snapshot.ball, first, BALL.RADIUS);
			const here = /* @__PURE__ */ new Set();
			for (const player of snapshot.players) {
				here.add(player.id);
				let man = this.men.get(player.id);
				const isNew = !man;
				if (!man) {
					const team = player.team === "RED" ? 0 : 1;
					man = {
						x: 0,
						y: 0,
						vx: 0,
						vy: 0,
						slowing: 0,
						at: {
							x: 0,
							y: 0
						},
						off: {
							x: 0,
							y: 0
						},
						team,
						face: {
							x: team ? -1 : 1,
							y: 0
						}
					};
					this.men.set(player.id, man);
				}
				const { vx, vy } = man;
				const before = Math.hypot(vx, vy);
				const now = Math.hypot(player.vx, player.vy);
				const straight = player.vx * vx - player.vy * vy > .99 * before * now;
				man.slowing = straight && now < before - 10 ? PLAYER.SLOWING : 0;
				jumped = this.arrive(man, player, isNew, PLAYER.RADIUS) || jumped;
			}
			for (const id of this.men.keys()) if (!here.has(id)) this.men.delete(id);
			if (jumped) this.trail.fill(0);
		}
		/** Takes in where the server says something is. Returns whether it had to jump there. */
		arrive(mover, server, isNew, radius) {
			mover.at.x = server.x - MIDDLE_X;
			mover.at.y = MIDDLE_Y - server.y;
			mover.vx = server.vx;
			mover.vy = -server.vy;
			const guess = this.guess(mover, radius);
			mover.off.x = mover.x - guess.x;
			mover.off.y = mover.y - guess.y;
			if (!isNew && Math.hypot(mover.off.x, mover.off.y) <= JUMP) return false;
			mover.off.x = mover.off.y = 0;
			mover.x = guess.x;
			mover.y = guess.y;
			return true;
		}
		/** Where something is by now, if it carried on as it was going. Never through a wall. */
		guess(mover, radius) {
			const { at, vx, vy, slowing } = mover;
			const speed = Math.hypot(vx, vy);
			let ahead = this.playing ? Math.min(this.age, CARRY_ON) : 0;
			if (slowing && speed) {
				const t = Math.min(ahead, speed / slowing);
				ahead = t - slowing * t * t / (2 * speed);
			}
			const inMouth = Math.abs(at.y) < Pitch.GOAL_OPENING / 2;
			const maxX = Math.max(Math.abs(at.x), inMouth ? HX + Pitch.GOAL_DEPTH - radius : HX - radius);
			const maxY = Math.max(Math.abs(at.y), HY - radius);
			return {
				x: Math.max(-maxX, Math.min(maxX, at.x + vx * ahead)),
				y: Math.max(-maxY, Math.min(maxY, at.y + vy * ahead))
			};
		}
		/** Puts everything where it is drawn now. */
		move() {
			const left = Math.exp(-this.sinceNews / SETTLE);
			const place = (mover, radius) => {
				const guess = this.guess(mover, radius);
				mover.x = guess.x + mover.off.x * left;
				mover.y = guess.y + mover.off.y * left;
			};
			place(this.ball, BALL.RADIUS);
			for (const man of this.men.values()) place(man, PLAYER.RADIUS);
		}
		/** Turns a player to where they run. Standing still, they keep looking the same way. */
		turn(man, dt) {
			const speed = Math.hypot(man.vx, man.vy);
			if (speed < 5) return;
			const ease = 1 - Math.exp(-dt * 7);
			man.face.x += (man.vx / speed - man.face.x) * ease;
			man.face.y += (man.vy / speed - man.face.y) * ease;
		}
		roll(mx, my) {
			const l = Math.hypot(mx, my);
			const a = l / BALL.RADIUS;
			if (a <= 1e-5 || l > JUMP) return;
			const ux = -my / l;
			const uy = mx / l;
			const c = Math.cos(a);
			const s = -Math.sin(a);
			const k = 1 - c;
			this.spin = multiply(this.spin, [
				c + ux * ux * k,
				ux * uy * k,
				uy * s,
				ux * uy * k,
				c + uy * uy * k,
				-ux * s,
				-uy * s,
				ux * s,
				c
			]);
		}
		dab(x, y, r, channel, v) {
			const cx = (x / 1280 + .5) * TRAIL_WIDTH;
			const cy = (y / 853.333 + .5) * TRAIL_HEIGHT;
			const size = r / 4;
			const right = Math.min(TRAIL_WIDTH - 1, cx + size);
			const top = Math.min(TRAIL_HEIGHT - 1, cy + size);
			for (let j = Math.max(0, Math.floor(cy - size)); j <= top; j++) for (let i = Math.max(0, Math.floor(cx - size)); i <= right; i++) {
				const q = 1 - Math.hypot(i + .5 - cx, j + .5 - cy) / size;
				const k = (j * TRAIL_WIDTH + i) * 3 + channel;
				if (q > 0) this.trail[k] = Math.max(this.trail[k], v * Math.min(1, q * 1.6));
			}
		}
		leave(dt, from) {
			const { trail, ball } = this;
			const ballFade = Math.exp(-dt * 2.6);
			const menFade = Math.exp(-dt * 2.2);
			for (let i = 0; i < trail.length; i += 3) {
				trail[i] *= ballFade;
				trail[i + 1] *= menFade;
				trail[i + 2] *= menFade;
			}
			if (Math.hypot(ball.x - from.x, ball.y - from.y) < JUMP) {
				const v = Math.min(1, Math.hypot(ball.vx, ball.vy) / 200);
				for (let k = 0; k <= 3; k++) this.dab(from.x + (ball.x - from.x) * k / 3, from.y + (ball.y - from.y) * k / 3, 9, 0, v);
			}
			for (const man of this.men.values()) this.dab(man.x, man.y, 20, 1 + man.team, Math.min(1, Math.hypot(man.vx, man.vy) / 200) * .8);
		}
		program(fragment) {
			const gl = this.gl;
			const id = gl.createProgram();
			for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment.trim()]]) {
				const shader = gl.createShader(type);
				if (!shader) break;
				gl.shaderSource(shader, source);
				gl.compileShader(shader);
				gl.attachShader(id, shader);
				gl.deleteShader(shader);
				if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(shader) ?? "Shader error");
			}
			gl.linkProgram(id);
			if (!gl.getProgramParameter(id, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(id) ?? "Shader error");
			const found = /* @__PURE__ */ new Map();
			return {
				id,
				at: (name) => {
					if (!found.has(name)) found.set(name, gl.getUniformLocation(id, name));
					return found.get(name) ?? null;
				}
			};
		}
		texture(w, h, mips) {
			const gl = this.gl;
			const texture = gl.createTexture();
			gl.bindTexture(gl.TEXTURE_2D, texture);
			gl.texStorage2D(gl.TEXTURE_2D, mips ? Math.floor(Math.log2(Math.max(w, h))) + 1 : 1, gl.RGBA8, w, h);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
			gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
			return texture;
		}
		/** Draws the pitch markings and their glow into a texture, once. */
		bake() {
			const gl = this.gl;
			const [w, h] = [2560, 1706];
			const program = this.program(bake_default);
			const texture = this.texture(w, h, true);
			const buffer = gl.createFramebuffer();
			gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
			gl.viewport(0, 0, w, h);
			gl.useProgram(program.id);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
			gl.deleteFramebuffer(buffer);
			gl.deleteProgram(program.id);
			gl.bindTexture(gl.TEXTURE_2D, texture);
			gl.generateMipmap(gl.TEXTURE_2D);
			return texture;
		}
		setup() {
			const { gl } = this;
			if (!gl) return;
			try {
				const frame = this.program(FRAME);
				const lines = this.bake();
				const trail = this.texture(TRAIL_WIDTH, TRAIL_HEIGHT, false);
				const crowd = this.texture(284, ROWS, false);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
				this.graphics = {
					frame,
					lines,
					trail,
					crowd
				};
			} catch (error) {
				console.error("MatchScene can't draw here:", error);
				this.broken = true;
			}
		}
		onLost = (event) => {
			event.preventDefault();
			this.graphics = null;
			this.lostSince = performance.now();
		};
		onRestored = () => {
			this.lostSince = 0;
			this.setup();
		};
		free() {
			const { gl, graphics } = this;
			if (gl && graphics) {
				gl.deleteProgram(graphics.frame.id);
				for (const t of [
					graphics.lines,
					graphics.trail,
					graphics.crowd
				]) gl.deleteTexture(t);
			}
			this.graphics = null;
			gl?.getExtension("WEBGL_lose_context")?.loseContext();
		}
		/** Draws at a lower resolution if frames take longer than about 26 ms, to keep it smooth. */
		watchSpeed() {
			const now = performance.now();
			const gap = (now - this.lastFrame) / 1e3;
			this.lastFrame = now;
			if (gap >= .3) return;
			this.running += gap;
			this.slow = this.slow * .95 + gap * .05;
			if (this.slow > .026 && this.quality > .55 && this.running > 2) {
				this.quality -= .12;
				this.slow = .016;
			}
		}
		size() {
			const { canvas } = this;
			const box = canvas.getBoundingClientRect();
			const scale = Math.min(devicePixelRatio || 1, 2) * this.quality;
			const w = Math.max(2, Math.round(box.width * scale));
			const h = Math.max(2, Math.round(box.height * scale));
			if (canvas.width !== w || canvas.height !== h) {
				canvas.width = w;
				canvas.height = h;
			}
		}
		draw(playerId) {
			const { gl, graphics, canvas, ball, wave, trail, trailBytes, menData, faceData } = this;
			if (!gl || !graphics || gl.isContextLost()) return;
			this.size();
			const { at, id } = graphics.frame;
			const { width, height } = canvas;
			gl.useProgram(id);
			gl.viewport(0, 0, width, height);
			for (let i = 0; i < TRAIL_WIDTH * TRAIL_HEIGHT; i++) for (let k = 0; k < 3; k++) trailBytes[i * 4 + k] = trail[i * 3 + k] * 255;
			gl.activeTexture(gl.TEXTURE0);
			gl.bindTexture(gl.TEXTURE_2D, graphics.lines);
			gl.activeTexture(gl.TEXTURE1);
			gl.bindTexture(gl.TEXTURE_2D, graphics.trail);
			gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TRAIL_WIDTH, TRAIL_HEIGHT, gl.RGBA, gl.UNSIGNED_BYTE, trailBytes);
			gl.activeTexture(gl.TEXTURE2);
			gl.bindTexture(gl.TEXTURE_2D, graphics.crowd);
			gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 284, ROWS, gl.RGBA, gl.UNSIGNED_BYTE, this.crowd.bytes);
			gl.uniform1i(at("uA"), 0);
			gl.uniform1i(at("uTrail"), 1);
			gl.uniform1i(at("uCrowd"), 2);
			const men = [...this.men];
			for (let i = 0; i < MEN; i++) {
				const [key, man] = men[i] ?? [];
				const length = man ? Math.hypot(man.face.x, man.face.y) || 1 : 1;
				menData.set(man ? [
					man.x,
					man.y,
					man.team,
					key === playerId ? 1 : 0
				] : [
					FAR_AWAY,
					0,
					0,
					0
				], i * 4);
				faceData.set(man ? [man.face.x / length, man.face.y / length] : [1, 0], i * 2);
			}
			gl.uniform2f(at("uMid"), width / 2, height / 2);
			gl.uniform1f(at("uZoom"), Math.min(width / VIEW_WIDTH, height / VIEW_HEIGHT));
			gl.uniform1f(at("uTime"), this.time);
			gl.uniform3fv(at("uGlow"), CYAN);
			gl.uniform3fv(at("uEdge"), WHITE);
			gl.uniform4fv(at("uMen"), menData);
			gl.uniform2fv(at("uFace"), faceData);
			gl.uniform3f(at("uBall"), this.snapshot ? ball.x : FAR_AWAY, ball.y, 0);
			gl.uniformMatrix3fv(at("uSpin"), true, this.spin);
			gl.uniform2fv(at("uMood"), this.crowd.feeling);
			gl.uniform1f(at("uDusk"), this.dusk);
			gl.uniform4f(at("uWave"), wave.x, wave.r, wave.s, wave.team);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
		}
	};
	//#endregion
	//#region lib/match/matchEnd.ts
	/** Before this many milliseconds nothing skips it, so a late click or key doesn't by accident. */
	var SKIP_AFTER = 1e3;
	/** Space is also the kick. It only skips after this long without it, so kicking on doesn't. */
	var KICK_PAUSE = 500;
	/**
	* Says who won, over the pitch, for a few seconds before the results. Space, Enter or a
	* click skips it. It runs on its own clock, so the results always come, even if nothing can be drawn. Returns a way to stop it.
	*/
	function showMatchEnd(host, { winner, ballHigh, seconds, onDone }) {
		const words = document.createElement("div");
		words.className = "tbg-match-end";
		if (winner) words.dataset.team = winner.toLowerCase();
		if (ballHigh) words.dataset.low = "";
		words.innerHTML = `<strong role="status">${winner ? `${TEAM_NAMES[winner]} wins` : "Draw"}</strong>`;
		host.appendChild(words);
		let stopped = false;
		const started = performance.now();
		let lastKick = started;
		const stop = () => {
			stopped = true;
			clearTimeout(timer);
			window.removeEventListener("keydown", onKey, true);
			window.removeEventListener("click", onClick, true);
			words.remove();
		};
		const finish = () => {
			if (stopped) return;
			stop();
			onDone();
		};
		const skip = (event) => {
			if (event.target instanceof Element && event.target.closest("button")) return;
			if (performance.now() - started < SKIP_AFTER) return;
			event.preventDefault();
			event.stopImmediatePropagation();
			finish();
		};
		const onKey = (event) => {
			if (event.key === " ") {
				const pause = performance.now() - lastKick;
				lastKick = performance.now();
				if (!event.repeat && pause > KICK_PAUSE) skip(event);
			} else if (event.key === "Enter" && !event.repeat) skip(event);
		};
		const onClick = (event) => skip(event);
		const timer = setTimeout(finish, seconds * 1e3);
		window.addEventListener("keydown", onKey, true);
		window.addEventListener("click", onClick, true);
		return stop;
	}
	//#endregion
	exports.DRAW_SECONDS = DRAW_SECONDS;
	exports.MatchScene = MatchScene;
	exports.Pitch = Pitch;
	exports.WIN_SECONDS = WIN_SECONDS;
	exports.showMatchEnd = showMatchEnd;
	return exports;
})({});
