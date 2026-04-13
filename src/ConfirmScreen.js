// Copyright (C) 2021, Zent Cash Foundation
//
// Please see the included LICENSE file for more information.

import React from 'react';

import * as Animatable from 'react-native-animatable';

import AntDesign from 'react-native-vector-icons/AntDesign';

import { HeaderButtons, HeaderButton, Item } from 'react-navigation-header-buttons';

import { StackActions } from 'react-navigation';

import {
    WalletErrorCode, prettyPrintAmount,
} from 'turtlecoin-wallet-backend';

import {
    View, Text, ScrollView,
} from 'react-native';

import { Input, Button } from 'react-native-elements';

import Config from './Config';

import { Globals } from './Globals';
import { Authenticate } from './Authenticate';
import { BottomButton } from './SharedComponents';
import { navigateWithDisabledBack, getArrivalTime } from './Utilities';

/* ------------------------------------------------------------------ */
/*  CrossButton                                                         */
/* ------------------------------------------------------------------ */

const CrossIcon = passMeFurther => (
    <HeaderButton {...passMeFurther} IconComponent={AntDesign} iconSize={23} color='red'/>
);

class CrossButton extends React.Component {
    render() {
        return (
            <HeaderButtons HeaderButtonComponent={CrossIcon}>
                <Item
                    title=''
                    iconName='close'
                    onPress={() => {
                        this.props.navigation.dispatch(StackActions.popToTop());
                        this.props.navigation.navigate('Main');
                    }}
                    buttonWrapperStyle={{ marginRight: 10 }}
                />
            </HeaderButtons>
        );
    }
}

/* ------------------------------------------------------------------ */
/*  ModifyMemo                                                          */
/* ------------------------------------------------------------------ */

class ModifyMemo extends React.Component {
    render() {
        return (
            <Input
                containerStyle={{ width: '100%' }}
                inputContainerStyle={{
                    borderColor: this.props.screenProps.theme.notVeryVisibleColour,
                    borderWidth: 1,
                    borderRadius: 2,
                    width: '100%',
                    height: 30,
                }}
                inputStyle={{
                    color: this.props.screenProps.theme.primaryColour,
                    fontSize: 14,
                }}
                value={this.props.memo}
                onChangeText={(text) => {
                    if (this.props.onChange) {
                        this.props.onChange(text);
                    }
                }}
            />
        );
    }
}

/* ------------------------------------------------------------------ */
/*  ConfirmScreen                                                       */
/*                                                                      */
/*  Parámetros de navegación esperados:                                 */
/*    payee        – { nickname, address, paymentID }                   */
/*    amount       – entero atómico (ignorado si sendAll=true)          */
/*    sendAll      – boolean                                            */
/*    rootRoute    – nombre de la ruta raíz del stack actual            */
/*                   ('ChoosePayee' en Transfer, 'QuickPay' en QP)      */
/* ------------------------------------------------------------------ */

export class ConfirmScreen extends React.Component {
    static navigationOptions = ({ navigation }) => ({
        headerRight: (
            <CrossButton navigation={navigation}/>
        ),
    });

    constructor(props) {
        super(props);
        this.state = {};
    }

    async componentDidMount() {
        const [unlockedBalance] = await Globals.wallet.getBalance();

        const { payee, amount, sendAll, rootRoute } = this.props.navigation.state.params;

        const fullAmount = sendAll ? unlockedBalance : amount;
        const devFee     = Math.floor((fullAmount * Config.devFeePercentage) / 100);
        const [, nodeFee] = Globals.wallet.getNodeFee();

        this.setState({
            memo: '',
            modifyMemo: false,
            preparedTransaction: false,
            haveError: false,
            payee,
            amount,
            sendAll,
            rootRoute,          // usado en "Send Transaction" y en los botones "Change"
            unlockedBalance,
            devFee,
            nodeFee,
        });

        this.prepareTransaction();
    }

    async prepareTransaction() {
        const payments = [];

        if (this.state.sendAll) {
            payments.push([this.state.payee.address, 1]);
        } else {
            payments.push([this.state.payee.address, this.state.amount]);
        }

        if (this.state.devFee > 0) {
            payments.push([Config.devFeeAddress, this.state.devFee]);
        }

        const result = await Globals.wallet.sendTransactionAdvanced(
            payments,
            undefined, // mixin
            undefined, // fee
            this.state.payee.paymentID,
            undefined, // subWalletsToTakeFrom
            undefined, // changeAddress
            false,     // relayToNetwork
            this.state.sendAll,
        );

        if (result.success) {
            let actualAmount = this.state.amount;

            if (this.state.sendAll) {
                let transactionSum = 0;
                for (const input of result.preparedTransaction.inputs) {
                    transactionSum += input.input.amount;
                }
                actualAmount = transactionSum
                             - result.fee
                             - this.state.devFee
                             - this.state.nodeFee;
            }

            this.setState({
                preparedTransaction: true,
                haveError: false,
                fee: result.fee,
                hash: result.transactionHash,
                recipientAmount: actualAmount,
                feeTotal: result.fee + this.state.devFee + this.state.nodeFee,
            });
        } else {
            this.setState({
                preparedTransaction: true,
                haveError: true,
                error: result.error,
            });
        }
    }

    preparingScreen() {
        return (
            <View style={{
                flex: 1,
                alignItems: 'flex-start',
                justifyContent: 'flex-start',
                marginTop: 60,
                marginHorizontal: 30,
            }}>
                <Animatable.Text
                    style={{ color: this.props.screenProps.theme.primaryColour, fontSize: 25 }}
                    animation='pulse'
                    iterationCount='infinite'
                >
                    Estimating transaction fee, please wait...
                </Animatable.Text>
            </View>
        );
    }

    errorScreen() {
        let errorMessage = this.state.error.toString();

        if (this.state.error.errorCode === WalletErrorCode.NOT_ENOUGH_BALANCE) {
            errorMessage = this.state.sendAll
                ? 'Unfortunately, your balance is too low to cover the network fee required to send your funds.'
                : 'Not enough balance to cover amount including fees!\n' +
                  'Either reduce the amount you are sending, or use the "send all" option to send the max possible.\n\n';
        }

        return (
            <View style={{
                flex: 1,
                alignItems: 'flex-start',
                justifyContent: 'flex-start',
                marginTop: 60,
                marginHorizontal: 30,
            }}>
                <Animatable.Text
                    style={{ color: 'red', fontSize: 25, marginBottom: 25, fontWeight: 'bold' }}
                    animation='shake'
                    delay={1000}
                >
                    Estimating fee and preparing transaction failed!
                </Animatable.Text>
                <Text style={{ fontSize: 13 }}>{errorMessage}</Text>
            </View>
        );
    }

    confirmScreen() {
        const theme      = this.props.screenProps.theme;
        const rootRoute  = this.state.rootRoute;

        /* Solo el flujo Transfer tradicional tiene rutas de "Change" */
        const isTransfer = rootRoute === 'ChoosePayee';

        return (
            <View style={{ flex: 1, backgroundColor: theme.backgroundColour }}>
                <View style={{
                    alignItems: 'flex-start',
                    justifyContent: 'flex-start',
                    marginTop: 60,
                    marginHorizontal: 30,
                }}>
                    <Text style={{
                        color: theme.primaryColour,
                        fontSize: 25,
                        marginBottom: 25,
                        fontWeight: 'bold',
                    }}>
                        Review your transfer
                    </Text>
                </View>

                <ScrollView contentContainerStyle={{ paddingBottom: 70 }}>
                    <View style={{ marginHorizontal: 30, alignItems: 'flex-start' }}>
                        {/* Resumen rápido */}
                        <Text style={{ fontSize: 13, color: theme.slightlyMoreVisibleColour }}>
                            <Text style={{ color: theme.primaryColour, fontWeight: 'bold' }}>
                                {prettyPrintAmount(this.state.recipientAmount, Config)}{' '}
                            </Text>
                            will reach{' '}
                            <Text style={{ color: theme.primaryColour, fontWeight: 'bold' }}>
                                {this.state.payee.nickname}{'\'s '}
                            </Text>
                            account, in {getArrivalTime()}
                        </Text>

                        {/* Notes */}
                        <View style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            marginTop: 15,
                            width: '100%',
                            justifyContent: 'space-between',
                        }}>
                            <Text style={{ color: theme.primaryColour, fontWeight: 'bold' }}>
                                Notes
                            </Text>
                            <Button
                                title='Change'
                                onPress={() => this.setState({ modifyMemo: !this.state.modifyMemo })}
                                titleStyle={{ color: theme.primaryColour, fontSize: 13 }}
                                type="clear"
                            />
                        </View>
                        <View style={{ borderWidth: 0.7, borderColor: 'lightgrey', width: '100%' }}/>
                    </View>

                    <View style={{
                        alignItems: 'flex-start',
                        marginHorizontal: this.state.modifyMemo ? 20 : 30,
                        marginTop: 20,
                    }}>
                        {this.state.modifyMemo
                            ? <ModifyMemo
                                memo={this.state.memo}
                                onChange={(text) => this.setState({ memo: text })}
                                {...this.props}
                              />
                            : <Text style={{ color: theme.primaryColour, fontSize: 16 }}>
                                {this.state.memo === '' ? 'None' : this.state.memo}
                              </Text>
                        }
                    </View>

                    <View style={{ marginHorizontal: 30, alignItems: 'flex-start' }}>
                        {/* Payee details */}
                        <View style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            marginTop: 15,
                            width: '100%',
                            justifyContent: 'space-between',
                        }}>
                            <Text style={{
                                fontSize: 15,
                                color: theme.primaryColour,
                                fontWeight: 'bold',
                            }}>
                                {this.state.payee.nickname}{'\'s details'}
                            </Text>
                            {isTransfer &&
                                <Button
                                    title='Change'
                                    onPress={() => this.props.navigation.navigate('ChoosePayee')}
                                    titleStyle={{ color: theme.primaryColour, fontSize: 13 }}
                                    type="clear"
                                />
                            }
                        </View>
                        <View style={{ borderWidth: 0.7, borderColor: 'lightgrey', width: '100%' }}/>

                        <Text style={{ marginBottom: 5, marginTop: 20, color: theme.slightlyMoreVisibleColour }}>
                            Address
                        </Text>
                        <Text style={{ color: theme.primaryColour, fontSize: 16 }}>
                            {this.state.payee.address}
                        </Text>

                        {this.state.payee.paymentID !== '' &&
                            <View>
                                <Text style={{ marginBottom: 5, marginTop: 20 }}>Payment ID</Text>
                                <Text style={{ color: theme.primaryColour, fontSize: 16 }}>
                                    {this.state.payee.paymentID}
                                </Text>
                            </View>
                        }

                        {/* Transfer details */}
                        <View style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            marginTop: 15,
                            width: '100%',
                            justifyContent: 'space-between',
                        }}>
                            <Text style={{
                                fontSize: 15,
                                color: theme.primaryColour,
                                fontWeight: 'bold',
                            }}>
                                Transfer details
                            </Text>
                            {isTransfer &&
                                <Button
                                    title='Change'
                                    onPress={() => this.props.navigation.navigate('Transfer', {
                                        payee: this.state.payee,
                                    })}
                                    titleStyle={{ color: theme.primaryColour, fontSize: 13 }}
                                    type="clear"
                                />
                            }
                        </View>
                        <View style={{ borderWidth: 0.7, borderColor: 'lightgrey', width: '100%' }}/>

                        <Text style={{ marginBottom: 5, marginTop: 20, color: theme.slightlyMoreVisibleColour }}>
                            You're sending
                        </Text>
                        <Text style={{ color: theme.primaryColour, fontSize: 16 }}>
                            {prettyPrintAmount(
                                this.state.sendAll
                                    ? this.state.unlockedBalance
                                    : this.state.recipientAmount + this.state.feeTotal,
                                Config
                            )}
                        </Text>

                        <Text style={{ marginBottom: 5, marginTop: 20, color: theme.slightlyMoreVisibleColour }}>
                            {this.state.payee.nickname} gets
                        </Text>
                        <Text style={{ color: theme.primaryColour, fontSize: 16 }}>
                            {prettyPrintAmount(this.state.recipientAmount, Config)}
                        </Text>

                        <Text style={{ marginBottom: 5, marginTop: 20, color: theme.slightlyMoreVisibleColour }}>
                            Network fee
                        </Text>
                        <Text style={{ color: theme.primaryColour, fontSize: 16 }}>
                            {prettyPrintAmount(this.state.fee, Config)}
                        </Text>

                        {this.state.devFee > 0 &&
                            <View>
                                <Text style={{ marginBottom: 5, marginTop: 20, color: theme.slightlyMoreVisibleColour }}>
                                    Developer fee
                                </Text>
                                <Text style={{ color: theme.primaryColour, fontSize: 16 }}>
                                    {prettyPrintAmount(this.state.devFee, Config)}
                                </Text>
                            </View>
                        }

                        {this.state.nodeFee > 0 &&
                            <View>
                                <Text style={{ marginBottom: 5, marginTop: 20, color: theme.slightlyMoreVisibleColour }}>
                                    Node fee
                                </Text>
                                <Text style={{ color: theme.primaryColour, fontSize: 16 }}>
                                    {prettyPrintAmount(this.state.nodeFee, Config)}
                                </Text>
                            </View>
                        }

                        <View>
                            <Text style={{ marginBottom: 5, marginTop: 20, color: theme.slightlyMoreVisibleColour }}>
                                Total fee
                            </Text>
                            <Text style={{ color: theme.primaryColour, fontSize: 16 }}>
                                {prettyPrintAmount(this.state.feeTotal, Config)}
                            </Text>
                        </View>
                    </View>
                </ScrollView>

                <BottomButton
                    title="Send Transaction"
                    onPress={() => {
                        const params = {
                            amount:    this.state.recipientAmount,
                            address:   this.state.payee.address,
                            paymentID: this.state.payee.paymentID,
                            nickname:  this.state.payee.nickname,
                            memo:      this.state.memo,
                            hash:      this.state.hash,
                            rootRoute: this.state.rootRoute,
                        };

                        if (Globals.preferences.authConfirmation) {
                            Authenticate(
                                this.props.navigation,
                                'to confirm the transaction',
                                () => {
                                    this.props.navigation.dispatch(navigateWithDisabledBack(rootRoute));
                                    this.props.navigation.navigate('SendTransaction', params);
                                }
                            );
                        } else {
                            this.props.navigation.dispatch(navigateWithDisabledBack(rootRoute));
                            this.props.navigation.navigate('SendTransaction', params);
                        }
                    }}
                    {...this.props}
                />
            </View>
        );
    }

    render() {
        return (
            <View style={{ flex: 1, backgroundColor: this.props.screenProps.theme.backgroundColour }}>
                {this.state.preparedTransaction
                    ? this.state.haveError
                        ? this.errorScreen()
                        : this.confirmScreen()
                    : this.preparingScreen()
                }
            </View>
        );
    }
}
