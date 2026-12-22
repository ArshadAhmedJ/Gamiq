extends Node
# Gamiq capture recorder for Godot 4. Add as a child of the player (a Node3D); set `target` to the node whose position is recorded.
# Keeps every over-budget frame and every Nth other frame, writes a CSV on exit.

@export var build := 1
@export var platform := "pc"
@export var budget_ms := 33.3
@export var hitch_factor := 1.5
@export var sample_every := 30
@export var target: Node3D
@export var map_id := ""
@export var commit := ""  # optional source revision; falls back to env GAMIQ_COMMIT
@export var vcs := ""     # optional: git | perforce | plastic | svn | other; falls back to env GAMIQ_VCS

var _rows := PackedStringArray()
var _frames := 0
var _run_id := ""
var _map := ""
var _commit := ""
var _vcs := ""

func _ready() -> void:
	_run_id = "r_" + Time.get_datetime_string_from_system(true).replace(":", "").replace("-", "").replace("T", "_")
	_map = map_id if map_id != "" else get_tree().current_scene.name
	if target == null:
		target = get_parent()
	# invalid values are dropped, so the file is never rejected for them
	var c := (commit if commit != "" else OS.get_environment("GAMIQ_COMMIT")).strip_edges()
	var v := (vcs if vcs != "" else OS.get_environment("GAMIQ_VCS")).strip_edges().to_lower()
	var re_commit := RegEx.create_from_string("^[A-Za-z0-9._-]{1,64}$")
	_commit = c if re_commit.search(c) != null else ""
	_vcs = v if v in ["git", "perforce", "plastic", "svn", "other"] else ""

func _process(delta: float) -> void:
	var ms := delta * 1000.0
	var over := ms > budget_ms * hitch_factor
	if over or _frames % sample_every == 0:
		var p := target.global_position
		_rows.append("%s,%s,%d,%s,%.1f,%.1f,%.1f,%.1f,%.1f,%s" % [
			_run_id, _map, build, platform, Time.get_ticks_msec(), ms, p.x, p.z, p.y, "o" if over else "s"] + _extra())
	_frames += 1

func _extra() -> String:
	return ("," + _commit if _commit != "" else "") + ("," + _vcs if _vcs != "" else "")

func _notification(what: int) -> void:
	if what == NOTIFICATION_WM_CLOSE_REQUEST or what == NOTIFICATION_PREDELETE:
		var f := FileAccess.open("user://gamiq_%s.csv" % _run_id, FileAccess.WRITE)
		if f == null:
			return
		f.store_line("run_id,map,build,platform,t_ms,frame_ms,x,y,z,kept" + ("," + "commit" if _commit != "" else "") + ("," + "vcs" if _vcs != "" else ""))
		for r in _rows:
			f.store_line(r)
		f.store_line("# frames_total=%d sample_every=%d" % [_frames, sample_every])
		f.close()
