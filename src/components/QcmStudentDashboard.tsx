import React, { useState, useEffect, useCallback, useRef } from 'react';
import { canAccessQuiz, normalizeBadge } from '../constants/badges';
import { AccessDeniedModal } from './AccessDeniedModal';
import { Lock, Play } from 'lucide-react';
import ShimmerSkeleton from './ui/ShimmerSkeleton';

export const QcmStudentDashboard = ({ currentUser, onSelectQuiz }: { currentUser: any; onSelectQuiz?: (quiz: any) => void }) => {
  // Sélection par défaut du 1er Trimestre sans option "Tous les trimestres"
  const [selectedTrimester, setSelectedTrimester] = useState('1ER TRIMESTRE');
  const [selectedQuizForModal, setSelectedQuizForModal] = useState<any>(null);
  const [isDeniedModalOpen, setIsDeniedModalOpen] = useState(false);
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const userId = currentUser?.id || currentUser?._id || '';
  const userRole = currentUser?.role || 'student';
  const userGrade = currentUser?.grade || '';
  const userSection = currentUser?.section || '';
  const userBadge = currentUser?.activeBadge || currentUser?.badge || (currentUser as any)?.subscriptionBadge || '';
  const userBadgeNormalized = normalizeBadge(userBadge);

  const activeReqRef = useRef<AbortController | null>(null);
  const cachedQuizzesRef = useRef<any[] | null>(null);

  // Chargement des quiz du trimestre sélectionné avec mémorisation et cache Ref
  const fetchQuizzes = useCallback(async (checkMounted?: () => boolean) => {
    if (activeReqRef.current) {
      activeReqRef.current.abort();
    }
    const controller = new AbortController();
    activeReqRef.current = controller;

    if (!cachedQuizzesRef.current || cachedQuizzesRef.current.length === 0) {
      setIsLoading(true);
    }
    try {
      const res = await fetch(`/api/quizzes?trimester=${encodeURIComponent(selectedTrimester)}`, {
        signal: controller.signal,
        headers: {
          'x-user-role': userRole,
          'x-user-badge': userBadgeNormalized,
          'x-user-grade': userGrade,
          'x-user-section': userSection
        }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!checkMounted || checkMounted()) {
        const list = Array.isArray(json) ? json : (json.data || json.quizzes || []);
        cachedQuizzesRef.current = list;
        setQuizzes(list);
      }
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      console.error("Erreur de chargement des quiz:", err);
      if (!checkMounted || checkMounted()) {
        if (!cachedQuizzesRef.current) {
          setQuizzes([]);
        } else {
          setQuizzes(cachedQuizzesRef.current);
        }
      }
    } finally {
      if (!checkMounted || checkMounted()) {
        setIsLoading(false);
      }
    }
  }, [selectedTrimester, userRole, userBadgeNormalized, userGrade, userSection]);

  useEffect(() => {
    let isMounted = true;
    fetchQuizzes(() => isMounted);

    return () => {
      isMounted = false;
      if (activeReqRef.current) {
        activeReqRef.current.abort();
      }
    };
  }, [fetchQuizzes]);

  const handleOpenDeniedModal = (quiz: any) => {
    setSelectedQuizForModal(quiz);
    setIsDeniedModalOpen(true);
  };

  return (
    <div className="qcm-page-container flex flex-col gap-6 p-6">
      
      {/* Barre de navigation supérieure : Trimestres uniquement (Pas de 'Tous les trimestres') */}
      <div className="flex flex-wrap gap-2 mb-6">
        {['1ER TRIMESTRE', '2ÈME TRIMESTRE', '3ÈME TRIMESTRE'].map(tri => (
          <button
            key={tri}
            onClick={() => setSelectedTrimester(tri)}
            className={`px-4 py-2 rounded-xl text-xs font-bold uppercase transition cursor-pointer ${
              selectedTrimester === tri
                ? 'bg-blue-600 text-white shadow'
                : 'bg-gray-100 text-slate-600 hover:bg-gray-200'
            }`}
          >
            {tri}
          </button>
        ))}
      </div>

      {/* Grille des Quiz */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full py-2">
          <ShimmerSkeleton count={3} variant="card" />
        </div>
      ) : quizzes.length === 0 ? (
        <div className="p-8 text-center text-slate-400 font-semibold">Aucun quiz disponible pour ce trimestre.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {quizzes.map((quiz: any) => {
            const rawBadges = quiz.allowedBadges || quiz.allowedTiers || quiz.targetTiers || [quiz.requiredBadge || (quiz.isPremium ? 'ESSENTIEL' : 'FREEMIUM')];
            const badgeList: string[] = Array.isArray(rawBadges) ? rawBadges : [rawBadges];
            const hasAccess = quiz.isAccessible !== undefined ? quiz.isAccessible : canAccessQuiz(userBadgeNormalized, badgeList);

            return (
              <div key={quiz.id || quiz._id} className="bg-white border border-gray-100 rounded-2xl p-5 shadow-sm flex flex-col justify-between hover:shadow-md transition">
                <div>
                  {/* Badges du Quiz */}
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-purple-100 text-purple-700 uppercase">
                      {quiz.type === 'qcm' ? 'QCM INTERACTIF' : quiz.type === 'fllblanks' ? 'TEXTE À TROUS' : quiz.type === 'coding_challenge' ? 'DÉFI PYTHON' : (quiz.type || 'QCM INTERACTIF')}
                    </span>
                    {badgeList.map((badge: string, i: number) => (
                      <span key={i} className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-blue-100 text-blue-800 uppercase">
                        {badge}
                      </span>
                    ))}
                  </div>

                  <h3 className="font-bold text-slate-800 text-lg mb-1">{quiz.title || quiz.code}</h3>
                  <p className="text-sm text-slate-500 mb-4">{quiz.chapterTitle || quiz.chapter || quiz.description || ''}</p>
                </div>

                {/* Bouton d'action */}
                <div className="mt-4">
                  {hasAccess ? (
                    <button
                      onClick={() => {
                        if (onSelectQuiz) {
                          onSelectQuiz(quiz);
                        } else {
                          window.location.href = `#/qcm/play/${quiz.id || quiz._id}`;
                        }
                      }}
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
                    >
                      <span>►</span>
                      <span>Passer l'évaluation</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => handleOpenDeniedModal(quiz)}
                      className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl font-semibold flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
                    >
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>Accès refusé</span>
                    </button>
                  )}
                </div>

              </div>
            );
          })}
        </div>
      )}

      {/* Pop-up d'Accès Refusé */}
      <AccessDeniedModal
        isOpen={isDeniedModalOpen}
        onClose={() => setIsDeniedModalOpen(false)}
        selectedQuiz={selectedQuizForModal}
        userBadge={userBadgeNormalized}
      />
    </div>
  );
};

export default QcmStudentDashboard;
