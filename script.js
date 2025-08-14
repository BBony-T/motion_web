class PoseMatchingGame {
    constructor() {
        this.detector = null;
        this.video = null;
        this.canvas = null;
        this.ctx = null;
        this.isGameRunning = false;
        this.currentStage = 0;
        this.totalStages = 4;
        this.startTime = 0;
        this.stageStartTime = 0; // 각 단계별 시작 시간
        this.stageTimes = [];
        this.accuracies = [];
        this.isStageCompleted = false; // 현재 단계 완료 여부
        
        this.images = [
            'images/1.jpg',
            'images/2.jpg',
            'images/3.jpg',
            'images/4.jpg'
        ];
        
        this.init();
    }
    
    async init() {
        // DOM 요소들 가져오기
        this.video = document.getElementById('webcam');
        this.canvas = document.getElementById('poseCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        // 이벤트 리스너 설정
        document.getElementById('startBtn').addEventListener('click', () => this.startGame());
        document.getElementById('resetBtn').addEventListener('click', () => this.resetGame());
        
        // 포즈 감지 모델 초기화
        await this.initializePoseDetection();
        
        // 웹캠 설정
        await this.setupWebcam();
        
        // 초기 이미지 설정
        this.updateTargetImage();
    }
    
    async initializePoseDetection() {
        try {
            // MoveNet 모델 로드
            const model = poseDetection.SupportedModels.MoveNet;
            const detectorConfig = {
                modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING
            };
            
            this.detector = await poseDetection.createDetector(model, detectorConfig);
            console.log('포즈 감지 모델이 로드되었습니다.');
        } catch (error) {
            console.error('포즈 감지 모델 로드 실패:', error);
            this.showError('포즈 감지 모델을 로드할 수 없습니다. 인터넷 연결을 확인해주세요.');
        }
    }
    
    async setupWebcam() {
        try {
            // 먼저 권한 상태 확인
            const permissionStatus = await navigator.permissions.query({ name: 'camera' });
            
            if (permissionStatus.state === 'denied') {
                this.showError('카메라 권한이 거부되었습니다. 브라우저 설정에서 카메라 권한을 허용해주세요.');
                return;
            }
            
            // 웹캠 스트림 요청
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { 
                    width: { ideal: 640 },
                    height: { ideal: 480 },
                    facingMode: 'user' // 전면 카메라 사용
                }
            });
            
            this.video.srcObject = stream;
            
            this.video.addEventListener('loadeddata', () => {
                this.canvas.width = this.video.videoWidth;
                this.canvas.height = this.video.videoHeight;
                this.canvas.style.width = this.video.style.width;
                this.canvas.style.height = this.video.style.height;
                
                console.log('웹캠이 성공적으로 설정되었습니다.');
                this.showSuccess('웹캠이 준비되었습니다! 게임을 시작할 수 있습니다.');
            });
            
        } catch (error) {
            console.error('웹캠 접근 실패:', error);
            
            if (error.name === 'NotAllowedError') {
                this.showError('카메라 권한이 필요합니다. 브라우저에서 카메라 권한을 허용해주세요.');
            } else if (error.name === 'NotFoundError') {
                this.showError('카메라를 찾을 수 없습니다. 카메라가 연결되어 있는지 확인해주세요.');
            } else if (error.name === 'NotReadableError') {
                this.showError('카메라가 다른 애플리케이션에서 사용 중입니다. 다른 앱을 종료하고 다시 시도해주세요.');
            } else {
                this.showError('카메라 접근에 실패했습니다: ' + error.message);
            }
        }
    }
    
    showError(message) {
        // 기존 메시지 제거
        this.removeMessages();
        
        const errorDiv = document.createElement('div');
        errorDiv.className = 'message error-message';
        errorDiv.innerHTML = `
            <div class="message-content">
                <span class="message-icon">⚠️</span>
                <span class="message-text">${message}</span>
                <button class="message-close" onclick="this.parentElement.parentElement.remove()">×</button>
            </div>
        `;
        
        document.querySelector('.container').insertBefore(errorDiv, document.querySelector('.game-area'));
    }
    
    showSuccess(message) {
        // 기존 메시지 제거
        this.removeMessages();
        
        const successDiv = document.createElement('div');
        successDiv.className = 'message success-message';
        successDiv.innerHTML = `
            <div class="message-content">
                <span class="message-icon">✅</span>
                <span class="message-text">${message}</span>
                <button class="message-close" onclick="this.parentElement.parentElement.remove()">×</button>
            </div>
        `;
        
        document.querySelector('.container').insertBefore(successDiv, document.querySelector('.game-area'));
    }
    
    removeMessages() {
        const messages = document.querySelectorAll('.message');
        messages.forEach(msg => msg.remove());
    }
    
    startGame() {
        if (this.isGameRunning) return;
        
        // 웹캠이 준비되지 않았으면 경고
        if (!this.video.srcObject) {
            this.showError('웹캠이 준비되지 않았습니다. 카메라 권한을 확인해주세요.');
            return;
        }
        
        this.isGameRunning = true;
        this.currentStage = 0;
        this.stageTimes = [];
        this.accuracies = [];
        this.isStageCompleted = false;
        
        // 게임 시작 시간은 첫 번째 포즈를 맞추기 시작할 때 기록
        this.startTime = null;
        
        document.getElementById('startBtn').disabled = true;
        document.getElementById('results').style.display = 'none';
        
        this.updateTargetImage();
        this.gameLoop();
        
        console.log('게임이 시작되었습니다. 첫 번째 포즈를 맞춰주세요!');
        this.showSuccess('게임이 시작되었습니다! 첫 번째 포즈를 맞춰주세요.');
    }
    
    resetGame() {
        this.isGameRunning = false;
        this.currentStage = 0;
        this.stageTimes = [];
        this.accuracies = [];
        this.isStageCompleted = false;
        this.startTime = null;
        
        document.getElementById('startBtn').disabled = false;
        document.getElementById('results').style.display = 'none';
        document.getElementById('progressFill').style.width = '0%';
        document.getElementById('progressPercent').textContent = '0%';
        document.getElementById('currentStage').textContent = '1';
        
        this.updateTargetImage();
        
        console.log('게임이 리셋되었습니다.');
    }
    
    updateTargetImage() {
        if (this.currentStage < this.images.length) {
            document.getElementById('targetImage').src = this.images[this.currentStage];
            document.getElementById('currentStage').textContent = this.currentStage + 1;
        }
    }
    
    async gameLoop() {
        if (!this.isGameRunning) return;
        
        try {
            // 포즈 감지
            const poses = await this.detector.estimatePoses(this.video);
            
            if (poses.length > 0) {
                const userPose = poses[0];
                this.drawPose(userPose);
                
                // 포즈 일치도 계산
                const accuracy = this.calculatePoseAccuracy(userPose);
                this.updateProgress(accuracy);
                
                // 80% 이상 일치하면 다음 단계로
                if (accuracy >= 80 && !this.isStageCompleted) {
                    this.completeStage();
                }
            }
            
            // 다음 프레임에서 다시 실행
            requestAnimationFrame(() => this.gameLoop());
            
        } catch (error) {
            console.error('포즈 감지 오류:', error);
            requestAnimationFrame(() => this.gameLoop());
        }
    }
    
    completeStage() {
        this.isStageCompleted = true;
        
        // 첫 번째 포즈를 맞춘 시점에 게임 시작 시간 기록
        if (this.startTime === null) {
            this.startTime = Date.now();
            console.log('첫 번째 포즈 완성! 게임 타이머 시작.');
        }
        
        const stageTime = (Date.now() - this.startTime) / 1000;
        this.stageTimes.push(stageTime);
        
        // 현재 단계의 정확도 저장
        const currentAccuracy = parseInt(document.getElementById('progressPercent').textContent);
        this.accuracies.push(currentAccuracy);
        
        console.log(`단계 ${this.currentStage + 1} 완성! 소요 시간: ${stageTime.toFixed(1)}초`);
        
        // 성공 메시지 표시
        this.showSuccess(`단계 ${this.currentStage + 1} 완성! 다음 포즈를 맞춰주세요.`);
        
        // 잠시 후 다음 단계로
        setTimeout(() => {
            this.nextStage();
        }, 2000);
    }
    
    nextStage() {
        this.currentStage++;
        this.isStageCompleted = false;
        
        if (this.currentStage >= this.totalStages) {
            this.gameComplete();
        } else {
            this.updateTargetImage();
            // 다음 단계를 위한 준비
            this.updateProgress(0);
            console.log(`다음 단계: ${this.currentStage + 1}`);
        }
    }
    
    drawPose(pose) {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // 스켈레톤 그리기
        this.ctx.strokeStyle = '#00ff00';
        this.ctx.lineWidth = 2;
        
        // 주요 관절들을 연결하는 선 그리기
        const connections = [
            ['nose', 'left_eye'], ['nose', 'right_eye'],
            ['left_eye', 'left_ear'], ['right_eye', 'right_ear'],
            ['left_shoulder', 'right_shoulder'],
            ['left_shoulder', 'left_elbow'], ['right_shoulder', 'right_elbow'],
            ['left_elbow', 'left_wrist'], ['right_elbow', 'right_wrist'],
            ['left_shoulder', 'left_hip'], ['right_shoulder', 'right_hip'],
            ['left_hip', 'right_hip'],
            ['left_hip', 'left_knee'], ['right_hip', 'right_knee'],
            ['left_knee', 'left_ankle'], ['right_knee', 'right_ankle']
        ];
        
        connections.forEach(([start, end]) => {
            const startPoint = pose.keypoints.find(kp => kp.name === start);
            const endPoint = pose.keypoints.find(kp => kp.name === end);
            
            if (startPoint && endPoint && startPoint.score > 0.3 && endPoint.score > 0.3) {
                this.ctx.beginPath();
                this.ctx.moveTo(startPoint.x, startPoint.y);
                this.ctx.lineTo(endPoint.x, endPoint.y);
                this.ctx.stroke();
            }
        });
        
        // 관절점 그리기
        pose.keypoints.forEach(keypoint => {
            if (keypoint.score > 0.3) {
                this.ctx.fillStyle = '#ff0000';
                this.ctx.beginPath();
                this.ctx.arc(keypoint.x, keypoint.y, 4, 0, 2 * Math.PI);
                this.ctx.fill();
            }
        });
    }
    
    calculatePoseAccuracy(userPose) {
        // 간단한 포즈 일치도 계산
        // 실제로는 더 정교한 알고리즘이 필요하지만, 여기서는 기본적인 계산을 사용
        
        let totalScore = 0;
        let validKeypoints = 0;
        
        // 주요 관절들의 위치 점수 계산
        const keypoints = ['nose', 'left_shoulder', 'right_shoulder', 'left_elbow', 'right_elbow', 
                          'left_wrist', 'right_wrist', 'left_hip', 'right_hip', 'left_knee', 
                          'right_knee', 'left_ankle', 'right_ankle'];
        
        keypoints.forEach(name => {
            const keypoint = userPose.keypoints.find(kp => kp.name === name);
            if (keypoint && keypoint.score > 0.3) {
                // 각 관절의 신뢰도 점수를 기반으로 점수 계산
                totalScore += keypoint.score * 100;
                validKeypoints++;
            }
        });
        
        if (validKeypoints === 0) return 0;
        
        // 기본 점수 (자세가 안정적일 때)
        let baseScore = totalScore / validKeypoints;
        
        // 자세 안정성 보너스 (모든 주요 관절이 감지되었을 때)
        if (validKeypoints >= 10) {
            baseScore += 20;
        }
        
        return Math.min(100, Math.round(baseScore));
    }
    
    updateProgress(accuracy) {
        document.getElementById('progressFill').style.width = accuracy + '%';
        document.getElementById('progressPercent').textContent = accuracy + '%';
    }
    
    gameComplete() {
        this.isGameRunning = false;
        document.getElementById('startBtn').disabled = false;
        
        const totalTime = Math.round((Date.now() - this.startTime) / 1000);
        const averageAccuracy = Math.round(this.accuracies.reduce((a, b) => a + b, 0) / this.accuracies.length);
        
        document.getElementById('totalTime').textContent = totalTime;
        document.getElementById('averageAccuracy').textContent = averageAccuracy;
        document.getElementById('results').style.display = 'block';
        
        console.log('게임 완료!');
        console.log('총 소요 시간:', totalTime, '초');
        console.log('평균 일치도:', averageAccuracy, '%');
        
        this.showSuccess(`축하합니다! 모든 포즈를 완성했습니다! 총 소요 시간: ${totalTime}초`);
    }
}

// 페이지 로드 시 게임 초기화
document.addEventListener('DOMContentLoaded', () => {
    new PoseMatchingGame();
}); 