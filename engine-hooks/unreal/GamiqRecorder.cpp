#include "GamiqRecorder.h"
#include "GameFramework/Actor.h"
#include "Engine/World.h"
#include "Misc/App.h"
#include "Misc/FileHelper.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "Misc/CommandLine.h"
#include "HAL/PlatformMisc.h"

static bool GamiqIsCommit(const FString& S)
{
	if (S.Len() < 1 || S.Len() > 64) return false;
	for (const TCHAR C : S)
	{
		const bool bOk = (C >= 'A' && C <= 'Z') || (C >= 'a' && C <= 'z') || (C >= '0' && C <= '9') || C == '.' || C == '_' || C == '-';
		if (!bOk) return false;
	}
	return true;
}

UGamiqRecorder::UGamiqRecorder()
{
	PrimaryComponentTick.bCanEverTick = true;
}

void UGamiqRecorder::BeginPlay()
{
	Super::BeginPlay();
	RunId = TEXT("r_") + FDateTime::UtcNow().ToString(TEXT("%Y%m%d_%H%M%S"));
	MapName = GetWorld()->GetMapName();
	// the build number can be passed as -build=NNN on the command line
	FParse::Value(FCommandLine::Get(), TEXT("build="), Build);
	// invalid values are dropped, so the file is never rejected for them
	FString C = Commit.IsEmpty() ? FPlatformMisc::GetEnvironmentVariable(TEXT("GAMIQ_COMMIT")) : Commit;
	FString V = Vcs.IsEmpty() ? FPlatformMisc::GetEnvironmentVariable(TEXT("GAMIQ_VCS")) : Vcs;
	C = C.TrimStartAndEnd();
	V = V.TrimStartAndEnd().ToLower();
	CommitOut = GamiqIsCommit(C) ? C : FString();
	VcsOut = (V == TEXT("git") || V == TEXT("perforce") || V == TEXT("plastic") || V == TEXT("svn") || V == TEXT("other")) ? V : FString();
}

void UGamiqRecorder::TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction)
{
	Super::TickComponent(DeltaTime, TickType, ThisTickFunction);
	const float Ms = FApp::GetDeltaTime() * 1000.0f;
	const bool bOver = Ms > BudgetMs * HitchFactor;
	if (bOver || Frames % SampleEvery == 0)
	{
		const FVector P = GetOwner()->GetActorLocation();
		FString Extra;
		if (!CommitOut.IsEmpty()) Extra += TEXT(",") + CommitOut;
		if (!VcsOut.IsEmpty()) Extra += TEXT(",") + VcsOut;
		Rows += FString::Printf(TEXT("%s,%s,%d,%s,%.1f,%.1f,%.1f,%.1f,%.1f,%s%s\n"),
			*RunId, *MapName, Build, *Platform, GetWorld()->GetTimeSeconds() * 1000.0, Ms, P.X, P.Y, P.Z, bOver ? TEXT("o") : TEXT("s"), *Extra);
	}
	++Frames;
}

void UGamiqRecorder::EndPlay(const EEndPlayReason::Type Reason)
{
	const FString Csv = FString(TEXT("run_id,map,build,platform,t_ms,frame_ms,x,y,z,kept"))
		+ (CommitOut.IsEmpty() ? FString() : FString(TEXT(",commit"))) + (VcsOut.IsEmpty() ? FString() : FString(TEXT(",vcs"))) + TEXT("\n") + Rows
		+ FString::Printf(TEXT("# frames_total=%lld sample_every=%d\n"), Frames, SampleEvery);
	FFileHelper::SaveStringToFile(Csv, *(FPaths::ProjectSavedDir() / TEXT("Gamiq") / (TEXT("gamiq_") + RunId + TEXT(".csv"))));
	Super::EndPlay(Reason);
}
