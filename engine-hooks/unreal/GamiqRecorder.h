#pragma once

#include "CoreMinimal.h"
#include "Components/ActorComponent.h"
#include "GamiqRecorder.generated.h"

// Add to the player pawn. Keeps every over-budget frame and every Nth other frame, writes a CSV on EndPlay.
UCLASS(ClassGroup=(Custom), meta=(BlueprintSpawnableComponent))
class UGamiqRecorder : public UActorComponent
{
	GENERATED_BODY()

public:
	UGamiqRecorder();

	UPROPERTY(EditAnywhere, Category="Gamiq") int32 Build = 1;
	UPROPERTY(EditAnywhere, Category="Gamiq") FString Platform = TEXT("pc");
	UPROPERTY(EditAnywhere, Category="Gamiq") float BudgetMs = 33.3f;
	UPROPERTY(EditAnywhere, Category="Gamiq") float HitchFactor = 1.5f;
	UPROPERTY(EditAnywhere, Category="Gamiq") int32 SampleEvery = 30;
	// optional; fall back to the environment variables GAMIQ_COMMIT and GAMIQ_VCS (git | perforce | plastic | svn | other)
	UPROPERTY(EditAnywhere, Category="Gamiq") FString Commit;
	UPROPERTY(EditAnywhere, Category="Gamiq") FString Vcs;

	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type Reason) override;
	virtual void TickComponent(float DeltaTime, ELevelTick TickType, FActorComponentTickFunction* ThisTickFunction) override;

private:
	FString RunId;
	FString MapName;
	FString Rows;
	FString CommitOut;
	FString VcsOut;
	int64 Frames = 0;
};
