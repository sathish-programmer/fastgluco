import React from 'react';
import {
  Trash2,
  Loader2,
  Save,
  Bot
} from 'lucide-react';


export interface AiCoachSettingsViewProps {
  paymentConfig: any;
  setPaymentConfig: React.Dispatch<React.SetStateAction<any>>;
  savingPaymentConfig: boolean;
  handleConfigSubmit: (e: React.FormEvent) => Promise<void>;
}

export const AiCoachSettingsView: React.FC<AiCoachSettingsViewProps> = ({ paymentConfig, setPaymentConfig, savingPaymentConfig, handleConfigSubmit }) => {


  return (
            <div className="max-w-3xl">
              <div className="mb-6 flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold text-slate-800 flex items-center">
                    <Bot className="h-6 w-6 text-primary mr-2" />
                    Advanced AI Coach Configuration
                  </h2>
                  <p className="text-sm text-slate-500 font-medium mt-1">
                    Manage sequential chatbot questions and trigger limits for Premium users.
                  </p>
                </div>
              </div>

              {paymentConfig ? (
                <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm">
                  <form onSubmit={handleConfigSubmit} className="space-y-6">

                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">AI Trigger Threshold (mg/dL)</label>
                      <input
                        type="number"
                        min="50"
                        max="300"
                        required
                        value={paymentConfig.aiSpikeThreshold !== undefined ? paymentConfig.aiSpikeThreshold : 110}
                        onChange={(e) => setPaymentConfig({ ...paymentConfig, aiSpikeThreshold: parseInt(e.target.value) || 0 })}
                        className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-semibold bg-white focus:ring-2 focus:ring-primary/20"
                      />
                      <p className="text-[11px] text-slate-400 font-semibold mt-1">If a food logs causes a spike above this value, the AI Coaching Chat will be initiated.</p>
                    </div>

                    <div className="border-t border-slate-100 pt-6">
                      <div className="flex justify-between items-center mb-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Sequential AI Questions</label>
                          <p className="text-[11px] text-slate-400 font-semibold mt-1">These questions will be asked one-by-one by the AI assistant.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const newQ = [...(paymentConfig.aiQuestions || [])];
                            newQ.push('');
                            setPaymentConfig({ ...paymentConfig, aiQuestions: newQ });
                          }}
                          className="px-3 py-1.5 bg-primary/10 text-primary text-xs font-bold rounded-lg hover:bg-primary/20"
                        >
                          + Add Question
                        </button>
                      </div>

                      <div className="space-y-3">
                        {(paymentConfig.aiQuestions || []).map((q: string, i: number) => (
                          <div key={i} className="flex space-x-2">
                            <div className="flex-1">
                              <input
                                type="text"
                                value={q}
                                placeholder={`Question ${i + 1}`}
                                onChange={(e) => {
                                  const newQ = [...paymentConfig.aiQuestions];
                                  newQ[i] = e.target.value;
                                  setPaymentConfig({ ...paymentConfig, aiQuestions: newQ });
                                }}
                                className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-semibold bg-white focus:ring-2 focus:ring-primary/20"
                                required
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const newQ = paymentConfig.aiQuestions.filter((_: any, idx: number) => idx !== i);
                                setPaymentConfig({ ...paymentConfig, aiQuestions: newQ });
                              }}
                              className="p-3 text-red-500 bg-red-50 hover:bg-red-100 rounded-xl transition-colors"
                            >
                              <Trash2 className="h-5 w-5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="border-t border-slate-100 pt-6">
                      <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">AI Completion / Final Response</label>
                      <textarea
                        required
                        rows={3}
                        value={paymentConfig.aiCompletionMessage || ''}
                        onChange={(e) => setPaymentConfig({ ...paymentConfig, aiCompletionMessage: e.target.value })}
                        placeholder="Thank you for sharing this context. Remember to stay hydrated and walk 15 mins after heavy meals!"
                        className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-semibold bg-white resize-none focus:ring-2 focus:ring-primary/20"
                      />
                      <p className="text-[11px] text-slate-400 font-semibold mt-1">The automated response sent immediately after the user answers the final question.</p>
                    </div>

                    {/* Hydration Tracker Settings */}
                    <div className="border-t border-slate-100 pt-6">
                      <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center space-x-2">
                        <span>💧</span>
                        <span>Hydration Tracker Configuration</span>
                      </h3>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Enable Hydration Tracker</label>
                          <div className="flex items-center space-x-3 mt-1">
                            <input
                              type="checkbox"
                              checked={paymentConfig.enableHydrationTracker !== false}
                              onChange={(e) => setPaymentConfig({ ...paymentConfig, enableHydrationTracker: e.target.checked })}
                              className="h-5 w-5 text-primary border-slate-300 rounded focus:ring-primary"
                              id="enableHydrationTracker"
                            />
                            <label htmlFor="enableHydrationTracker" className="text-xs font-bold text-slate-600">
                              {paymentConfig.enableHydrationTracker !== false ? 'Enabled (ON)' : 'Disabled (OFF)'}
                            </label>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">Daily Hydration Target Goal (ml)</label>
                          <input
                            type="number"
                            min="500"
                            max="10000"
                            step="50"
                            required
                            value={paymentConfig.hydrationDailyLimitMl !== undefined ? paymentConfig.hydrationDailyLimitMl : 3000}
                            onChange={(e) => setPaymentConfig({ ...paymentConfig, hydrationDailyLimitMl: parseInt(e.target.value) || 0 })}
                            className="w-full px-4 py-3 border border-slate-200 rounded-xl text-sm font-semibold bg-white focus:ring-2 focus:ring-primary/20"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Workout Tracker Settings */}
                    <div className="border-t border-slate-100 pt-6">
                      <h3 className="text-sm font-bold text-slate-700 mb-4 flex items-center space-x-2">
                        <span>🏃</span>
                        <span>Workout Tracker Configuration</span>
                      </h3>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">Enable Workout Tracker</label>
                          <div className="flex items-center space-x-3 mt-1">
                            <input
                              type="checkbox"
                              checked={paymentConfig.enableWorkoutTracker !== false}
                              onChange={(e) => setPaymentConfig({ ...paymentConfig, enableWorkoutTracker: e.target.checked })}
                              className="h-5 w-5 text-primary border-slate-300 rounded focus:ring-primary"
                              id="enableWorkoutTracker"
                            />
                            <label htmlFor="enableWorkoutTracker" className="text-xs font-bold text-slate-600">
                              {paymentConfig.enableWorkoutTracker !== false ? 'Enabled (ON)' : 'Disabled (OFF)'}
                            </label>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end pt-4">
                      <button
                        type="submit"
                        disabled={savingPaymentConfig}
                        className="px-8 py-3 bg-primary text-white rounded-xl font-bold shadow-md hover:bg-primary-dark transition-all disabled:opacity-50 flex items-center"
                      >
                        {savingPaymentConfig ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <Save className="h-5 w-5 mr-2" />}
                        {savingPaymentConfig ? 'Saving...' : 'Save AI Settings'}
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="text-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin mx-auto text-primary" />
                </div>
              )}
            </div>
  );
};
