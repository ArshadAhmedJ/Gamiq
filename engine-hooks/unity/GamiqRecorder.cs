using System.Globalization;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using UnityEngine;
using UnityEngine.Networking;
using UnityEngine.SceneManagement;

// Gamiq capture recorder. Attach to the player. Keeps every over-budget frame and every Nth other frame, writes a CSV on quit.
public class GamiqRecorder : MonoBehaviour
{
    public int build = 1;
    public string platform = "pc";
    public float budgetMs = 33.3f;
    public float hitchFactor = 1.5f;
    public int sampleEvery = 30;
    public string triggerUrl = "";   // optional, development builds only
    public string triggerToken = "";
    public string commit = "";       // optional source revision; falls back to env GAMIQ_COMMIT
    public string vcs = "";          // optional: git | perforce | plastic | svn | other; falls back to env GAMIQ_VCS

    readonly StringBuilder rows = new StringBuilder();
    string runId, map, commitOut, vcsOut;
    long frames;

    void Start()
    {
        runId = "r_" + System.DateTime.UtcNow.ToString("yyyyMMdd_HHmmss");
        map = SceneManager.GetActiveScene().name;
        // invalid values are dropped, so the file is never rejected for them
        string c = string.IsNullOrEmpty(commit) ? System.Environment.GetEnvironmentVariable("GAMIQ_COMMIT") : commit;
        string v = string.IsNullOrEmpty(vcs) ? System.Environment.GetEnvironmentVariable("GAMIQ_VCS") : vcs;
        c = c == null ? "" : c.Trim();
        v = v == null ? "" : v.Trim().ToLowerInvariant();
        commitOut = Regex.IsMatch(c, "^[A-Za-z0-9._-]{1,64}$") ? c : "";
        vcsOut = Regex.IsMatch(v, "^(git|perforce|plastic|svn|other)$") ? v : "";
    }

    string Extra()
    {
        return (commitOut.Length > 0 ? "," + commitOut : "") + (vcsOut.Length > 0 ? "," + vcsOut : "");
    }

    void Update()
    {
        float ms = Time.unscaledDeltaTime * 1000f;
        bool over = ms > budgetMs * hitchFactor;
        if (over || frames % sampleEvery == 0)
        {
            Vector3 p = transform.position;
            rows.Append(string.Format(CultureInfo.InvariantCulture, "{0},{1},{2},{3},{4:F1},{5:F1},{6:F1},{7:F1},{8:F1},{9}{10}\n",
                runId, map, build, platform, Time.unscaledTime * 1000f, ms, p.x, p.z, p.y, over ? "o" : "s", Extra()));
        }
        frames++;
    }

    void OnApplicationQuit()
    {
        string csv = "run_id,map,build,platform,t_ms,frame_ms,x,y,z,kept"
            + (commitOut.Length > 0 ? ",commit" : "") + (vcsOut.Length > 0 ? ",vcs" : "") + "\n" + rows
            + "# frames_total=" + frames + " sample_every=" + sampleEvery + "\n";
        File.WriteAllText(Path.Combine(Application.persistentDataPath, "gamiq_" + runId + ".csv"), csv);
        if (Debug.isDebugBuild && !string.IsNullOrEmpty(triggerUrl))
        {
            var req = new UnityWebRequest(triggerUrl, "POST");
            req.uploadHandler = new UploadHandlerRaw(Encoding.ASCII.GetBytes(System.Convert.ToBase64String(Encoding.UTF8.GetBytes(csv))));
            req.SetRequestHeader("Content-Type", "text/plain");
            req.SetRequestHeader("X-HitchMap-Token", triggerToken);
            req.SendWebRequest();
        }
    }
}
